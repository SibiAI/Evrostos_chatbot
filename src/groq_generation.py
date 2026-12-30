import logging
import re
import time
from collections.abc import Mapping, Sequence

import httpx
from groq import (
    APIConnectionError,
    APIError,
    APIStatusError,
    APITimeoutError,
    RateLimitError,
)


logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 3
BASE_BACKOFF_SECONDS = 0.5
MAX_BACKOFF_SECONDS = 2.0
QUOTA_ERROR_CODES = {
    "billing_hard_limit_reached",
    "insufficient_quota",
    "quota_exceeded",
}
MODEL_ERROR_CODES = {
    "model_decommissioned",
    "model_not_found",
    "model_unavailable",
}


class GroqGenerationError(Exception):
    def __init__(self, kind: str):
        super().__init__(kind)
        self.kind = kind


class _InvalidCompletion(Exception):
    def __init__(self, choices_count, finish_reason, content_type, completion_tokens):
        super().__init__("Groq returned no usable text")
        self.choices_count = choices_count
        self.finish_reason = finish_reason
        self.content_type = content_type
        self.completion_tokens = completion_tokens


def _provider_error_code(error: APIStatusError) -> str | None:
    body = getattr(error, "body", None)
    if not isinstance(body, Mapping):
        return None

    details = body.get("error", body)
    if not isinstance(details, Mapping):
        return None

    code = details.get("code")
    if not isinstance(code, str):
        return None
    return re.sub(r"[^a-z0-9_]", "", code.lower())


def _completion_text(response) -> str:
    choices = getattr(response, "choices", None)
    choice_list = choices if isinstance(choices, Sequence) else ()
    choice = choice_list[0] if choice_list else None
    message = getattr(choice, "message", None) if choice is not None else None
    content = getattr(message, "content", None) if message is not None else None
    usage = getattr(response, "usage", None)
    completion_tokens = getattr(usage, "completion_tokens", None)
    finish_reason = getattr(choice, "finish_reason", None) if choice is not None else None

    if isinstance(content, str):
        text = content.strip()
    elif isinstance(content, list):
        text_parts = []
        for part in content:
            if isinstance(part, str):
                text_parts.append(part)
            elif isinstance(part, Mapping) and isinstance(part.get("text"), str):
                text_parts.append(part["text"])
        text = "\n".join(part.strip() for part in text_parts if part.strip())
    else:
        text = ""

    if not text:
        raise _InvalidCompletion(
            len(choice_list),
            finish_reason,
            type(content).__name__,
            completion_tokens,
        )
    return text


def _retry_delay(attempt: int) -> None:
    delay = min(BASE_BACKOFF_SECONDS * (2 ** (attempt - 1)), MAX_BACKOFF_SECONDS)
    time.sleep(delay)


def generate_text(client, model: str, messages, temperature: float, max_tokens: int,
                  return_usage: bool = False):
    for attempt in range(1, MAX_ATTEMPTS + 1):
        caught_exception = None
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        except APITimeoutError as exc:
            error_kind = "timeout"
            retryable = True
            caught_exception = exc
        except httpx.TimeoutException as exc:
            error_kind = "timeout"
            retryable = True
            caught_exception = exc
        except APIConnectionError as exc:
            error_kind = "connection"
            retryable = True
            caught_exception = exc
        except httpx.TransportError as exc:
            error_kind = "connection"
            retryable = True
            caught_exception = exc
        except RateLimitError as exc:
            error_code = _provider_error_code(exc)
            if error_code in QUOTA_ERROR_CODES:
                logger.warning("Groq quota limit reached (status=%s)", exc.status_code)
                raise GroqGenerationError("quota") from exc
            error_kind = "rate_limit"
            retryable = True
            caught_exception = exc
        except APIStatusError as exc:
            error_code = _provider_error_code(exc)
            if error_code in MODEL_ERROR_CODES or exc.status_code == 404:
                logger.error("Configured Groq model was rejected (status=%s)", exc.status_code)
                raise GroqGenerationError("model_unavailable") from exc
            if exc.status_code >= 500:
                error_kind = "provider_unavailable"
                retryable = True
                caught_exception = exc
            else:
                logger.error("Groq rejected a request (status=%s)", exc.status_code)
                raise GroqGenerationError("provider_error") from exc
        except APIError as exc:
            logger.error("Groq SDK request failed (type=%s)", type(exc).__name__)
            raise GroqGenerationError("provider_error") from exc
        else:
            try:
                text = _completion_text(response)
                usage = getattr(response, "usage", None)
                if return_usage:
                    prompt_tokens = (
                        usage.get("prompt_tokens")
                        if isinstance(usage, Mapping)
                        else getattr(usage, "prompt_tokens", None)
                    )
                    completion_tokens = (
                        usage.get("completion_tokens")
                        if isinstance(usage, Mapping)
                        else getattr(usage, "completion_tokens", None)
                    )
                    total_tokens = (
                        usage.get("total_tokens")
                        if isinstance(usage, Mapping)
                        else getattr(usage, "total_tokens", None)
                    )
                    return (
                        text,
                        {
                            "prompt_tokens": prompt_tokens,
                            "completion_tokens": completion_tokens,
                            "total_tokens": total_tokens,
                        },
                    )
                return text
            except _InvalidCompletion as exc:
                logger.warning(
                    "Groq returned no usable completion (attempt=%d/%d, choices=%d, "
                    "finish_reason=%s, content_type=%s, completion_tokens=%s)",
                    attempt,
                    MAX_ATTEMPTS,
                    exc.choices_count,
                    exc.finish_reason,
                    exc.content_type,
                    exc.completion_tokens,
                )
                if attempt < MAX_ATTEMPTS:
                    _retry_delay(attempt)
                    continue
                raise GroqGenerationError("invalid_response") from exc

        logger.warning(
            "Groq request failed (kind=%s, attempt=%d/%d)",
            error_kind,
            attempt,
            MAX_ATTEMPTS,
        )
        if retryable and attempt < MAX_ATTEMPTS:
            _retry_delay(attempt)
            continue
        raise GroqGenerationError(error_kind) from caught_exception

    raise GroqGenerationError("provider_error")

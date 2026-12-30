# Production Cleanup Report

This report records the audit before cleanup. The repository had existing uncommitted changes;
those changes are preserved and are not reverted.

## Git baseline

- Modified: `.gitignore`, `src/api.py`, `src/frontend/index.html`, `src/frontend/script.js`,
  `src/frontend/style.css`, and `src/groq_generation.py`.
- Deleted by the user before this audit: `data/customer_data.json` and four files under
  `python work/`. They were not restored or removed further.
- Untracked: `follow up question.txt`.

## Python cache cleanup

| File or folder | Reason | Application impact |
|---|---|---|
| `__pycache__/` | Generated Python bytecode cache. | No; safe to quarantine or recreate. |
| `src/__pycache__/` | Generated Python bytecode cache. | No; safe to quarantine or recreate. |

## Quarantine candidates

| File or folder | Reason | Application impact |
|---|---|---|
| `src/test_groq.py` | Manual real-provider smoke script that may call Groq. | No for `src/api.py`; quarantine until converted to an opt-in test. |
| `cosine_similarity_test.py` | Experimental similarity probe. | No for the FastAPI application. |

## Retained scripts

The remaining top-level and `src/` Python scripts are retained because they support
knowledge-base crawling, cleaning, chunking, embeddings, index generation, evaluation,
or an alternative Gradio entry point.

## Executed cleanup

| Item | Action | Application impact |
|---|---|---|
| `__pycache__/` | Moved to `.quarantine/root-__pycache__/`. | None. |
| `src/__pycache__/` | Moved to `.quarantine/src-__pycache__/`. | None. |
| `src/test_groq.py` | Moved to `.quarantine/manual-experimental/test_groq.py`. | None for FastAPI startup. It is no longer part of the normal source tree. |
| `cosine_similarity_test.py` | Moved to `.quarantine/manual-experimental/cosine_similarity_test.py`. | None for FastAPI startup. |

## Essential retained artifacts

- `.env` is local-only and ignored by Git.
- `.env.example` is retained with placeholder configuration.
- `requirements.txt`, `Procfile`, `railway.toml`, `README.md`, `Dockerfile`,
  `data/`, `embeddings/`, `src/frontend/`, and `src/api.py` are retained.

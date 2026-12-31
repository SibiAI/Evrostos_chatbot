const launcher = document.getElementById("chat-launcher");
const overlay = document.getElementById("chat-overlay");
const closeButton = document.getElementById("close-chat");
const minimizeButton = document.getElementById("minimize-chat");
const expandButton = document.getElementById("expand-chat");
const backButton = document.getElementById("demo-back");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendButton = document.getElementById("send-button");
const welcomeSection = document.getElementById("welcome-section");
const demoView = document.getElementById("demo-view");
const demoForm = document.getElementById("demo-form");
const demoSubmit = document.getElementById("demo-submit");
const demoError = document.getElementById("demo-error");
const demoSuccess = document.getElementById("demo-success");
const consentInput = document.getElementById("demo-consent");

const chatStreamUrl = document.querySelector('meta[name="evrostos-chat-api"]')?.content || "/chat/stream";
let chatSessionId = sessionStorage.getItem("evrostos-chat-session");
let isProcessing = false;
let isResetting = false;
let isSubmittingDemo = false;
let typingElement = null;
let activeView = "welcome";
let demoReturnFocus = null;
let chatAbortController = null;
let chatGeneration = 0;
let demoGeneration = 0;
let sessionResetPending = false;
let sessionResetPromise = null;

function setView(view) {
    activeView = view;
    welcomeSection.hidden = view !== "welcome";
    chatBox.hidden = view !== "chat";
    demoView.hidden = view !== "demo";
    document.getElementById("chat-footer").hidden = view === "demo";
}

function setChatOpen(isOpen) {
    overlay.classList.toggle("active", isOpen);
    overlay.setAttribute("aria-hidden", String(!isOpen));
    overlay.setAttribute("aria-modal", String(isOpen));
    launcher.classList.toggle("hidden", isOpen);
    launcher.setAttribute("aria-expanded", String(isOpen));

    if (isOpen) {
        window.requestAnimationFrame(() => {
            if (activeView === "demo") {
                document.getElementById("demo-name").focus();
            } else {
                userInput.focus();
            }
        });
    } else {
        launcher.focus();
    }
}

function resetLocalConversation() {
    chatGeneration++;
    demoGeneration++;
    if (chatAbortController) {
        chatAbortController.abort();
        chatAbortController = null;
    }

    isProcessing = false;
    hideTyping();
    chatBox.replaceChildren();
    userInput.value = "";
    userInput.disabled = false;
    chatSessionId = null;
    sessionStorage.removeItem("evrostos-chat-session");
    localStorage.removeItem("evrostos-chat-session");

    demoForm.reset();
    demoForm.hidden = false;
    demoError.textContent = "";
    demoError.hidden = true;
    demoSuccess.hidden = true;
    isSubmittingDemo = false;
    demoSubmit.disabled = false;
    demoSubmit.textContent = "Request a demo";
    demoReturnFocus = null;

    setView("welcome");
    updateInputState();
}

function resetServerSession() {
    if (sessionResetPromise) return sessionResetPromise;

    sessionResetPending = true;
    isResetting = true;
    updateInputState();
    const request = (async () => {
        try {
            const response = await fetch("/chat/reset", {
                method: "POST",
                credentials: "same-origin"
            });
            if (!response.ok) throw new Error("Chat reset failed.");
            const data = await response.json();
            if (typeof data.session_id !== "string" || !data.session_id) {
                throw new Error("Chat reset returned no session.");
            }
            chatSessionId = data.session_id;
            sessionResetPending = false;
            return true;
        } catch {
            chatSessionId = null;
            sessionStorage.removeItem("evrostos-chat-session");
            localStorage.removeItem("evrostos-chat-session");
            sessionResetPending = true;
            return false;
        } finally {
            isResetting = false;
            updateInputState();
        }
    })();

    sessionResetPromise = request.finally(() => {
        sessionResetPromise = null;
    });
    return sessionResetPromise;
}

async function ensureServerSessionIsFresh() {
    if (sessionResetPromise) await sessionResetPromise;
    if (!sessionResetPending) return true;
    return await resetServerSession();
}

function closeAndResetChat() {
    resetLocalConversation();
    setChatOpen(false);
    sessionResetPending = true;
    void resetServerSession();
}

launcher.addEventListener("click", () => setChatOpen(true));
closeButton.addEventListener("click", closeAndResetChat);
minimizeButton.addEventListener("click", () => setChatOpen(false));

const desktopLayout = window.matchMedia("(min-width: 601px)");
function setExpanded(isExpanded) {
    const shouldExpand = isExpanded && desktopLayout.matches;
    overlay.classList.toggle("expanded", shouldExpand);
    expandButton.setAttribute("aria-label", shouldExpand ? "Collapse chat" : "Expand chat");
    expandButton.setAttribute("title", shouldExpand ? "Collapse chat" : "Expand chat");
    expandButton.setAttribute("aria-pressed", String(shouldExpand));
}

expandButton.addEventListener("click", () => {
    setExpanded(!overlay.classList.contains("expanded"));
});
desktopLayout.addEventListener("change", (event) => {
    if (!event.matches) setExpanded(false);
});

overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        event.preventDefault();
        setChatOpen(false);
        return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(overlay.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter((element) => !element.closest("[hidden]"));
    if (!focusable.length) {
        event.preventDefault();
        overlay.focus();
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
    }
});

function shouldStickToBottom() {
    const distance = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight;
    return distance < 90;
}

function scrollToLatest(force = false) {
    if (!force && !shouldStickToBottom()) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    chatBox.scrollTo({
        top: chatBox.scrollHeight,
        behavior: reducedMotion ? "auto" : "smooth"
    });
}

function escapeHtml(text) {
    const element = document.createElement("div");
    element.textContent = String(text);
    return element.innerHTML;
}

function renderInlineMarkdown(text) {
    let html = escapeHtml(text);
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    html = html.replace(/(^|[^\*])\*([^*]+)\*/g, "$1<em>$2</em>");
    html = html.replace(/(^|[^_])_([^_]+)_/g, "$1<em>$2</em>");
    return html;
}

function renderMarkdown(text) {
    const fragment = document.createDocumentFragment();
    const lines = String(text).replace(/\r\n/g, "\n").split("\n");
    let index = 0;

    while (index < lines.length) {
        const line = lines[index].trim();
        if (!line) {
            index++;
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        if (heading) {
            const headingElement = document.createElement(`h${heading[1].length}`);
            headingElement.innerHTML = renderInlineMarkdown(heading[2]);
            fragment.appendChild(headingElement);
            index++;
            continue;
        }

        if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
            const ordered = /^\d+\.\s+/.test(line);
            const list = document.createElement(ordered ? "ol" : "ul");
            while (index < lines.length) {
                const itemLine = lines[index].trim();
                const itemMatch = itemLine.match(ordered ? /^\d+\.\s+(.+)$/ : /^[-*]\s+(.+)$/);
                if (!itemMatch) break;
                const item = document.createElement("li");
                item.innerHTML = renderInlineMarkdown(itemMatch[1]);
                list.appendChild(item);
                index++;
            }
            fragment.appendChild(list);
            continue;
        }

        const paragraph = document.createElement("p");
        const paragraphLines = [line];
        index++;
        while (index < lines.length) {
            const next = lines[index].trim();
            if (!next || /^(#{1,3})\s+/.test(next) || /^[-*]\s+/.test(next) || /^\d+\.\s+/.test(next)) break;
            paragraphLines.push(next);
            index++;
        }
        paragraph.innerHTML = renderInlineMarkdown(paragraphLines.join(" "));
        fragment.appendChild(paragraph);
    }
    return fragment;
}

function appendUserMessage(text) {
    const message = document.createElement("div");
    message.className = "message user-message";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.textContent = text;
    message.appendChild(bubble);
    chatBox.appendChild(message);
    scrollToLatest(true);
}

function appendSourceLink(content, sources) {
    if (!Array.isArray(sources)) return;
    for (const source of sources) {
        const url = typeof source === "string" ? source : source?.url;
        const title = typeof source === "string" ? "View source" : (source?.title || "View source");
        try {
            const parsed = new URL(url);
            if (parsed.protocol !== "https:" ||
                !["evrostoshealth.com", "www.evrostoshealth.com"].includes(parsed.hostname.toLowerCase())) {
                continue;
            }
            const sourceContainer = document.createElement("div");
            sourceContainer.className = "answer-source";
            const link = document.createElement("a");
            link.href = parsed.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = title;
            sourceContainer.appendChild(link);
            content.appendChild(sourceContainer);
            return;
        } catch {
            continue;
        }
    }
}

function isSmallTalk(question) {
    const normalized = question
        .trim()
        .toLowerCase()
        .replace(/[.!?]+$/, "")
        .replace(/\s+/g, " ");
    return /^(?:hi|hello|hey)(?:\s+(?:there|evie))?$|^(?:good morning|good afternoon|good evening|cool|nice|great|awesome|thanks?(?: a lot| so much)?|thank you(?: so much)?|thx|appreciate it|are you (?:an? )?ai(?: assistant)?|who are you|what is your name|what's your name|how are you|how's it going)$/.test(normalized);
}

function isServiceRelatedAnswer(question, answer) {
    if (isSmallTalk(question)) return false;
    const serviceTerms = /\b(?:remote patient monitoring|rpm|skilled nursing(?: facility| facilities)?|snf|revenue cycle(?: management)?|rcm|billing|claims?|software development|software solutions|ehr(?: integration| integrations)?|integrations?)\b/i;
    const serviceIntent = /\b(?:what do you offer|what does evrostos do|how can you help|how does evrostos help)\b|\b(?:what|which|tell me about|describe|explain)\b.{0,40}\b(?:services?|solutions?)\b/i;
    return serviceTerms.test(question) || serviceTerms.test(answer) || serviceIntent.test(question);
}

function createFeedbackBar(messageId) {
    const feedbackBar = document.createElement("div");
    feedbackBar.className = "feedback-bar";
    let given = false;

    ["Helpful", "Not helpful"].forEach((label, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "feedback-btn";
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-pressed", "false");
        button.title = label;
        button.innerHTML = index === 0
            ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v10H3V10h4zm2 10V10l4-7c2 0 3 1 3 3v4h4l-1.5 7H9z"/></svg>'
            : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14V4H3v10h4zm2-10v10l4 7c2 0 3-1 3-3v-4h4l-1.5-7H9z"/></svg>';
        button.addEventListener("click", async () => {
            if (given) return;
            given = true;
            button.classList.add("selected");
            button.setAttribute("aria-pressed", "true");
            feedbackBar.querySelectorAll("button").forEach((item) => item.disabled = true);
            try {
                const response = await fetch("/feedback", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        message_id: messageId,
                        rating: index === 0 ? "helpful" : "not_helpful"
                    })
                });
                if (!response.ok) throw new Error("Feedback request failed.");
                status.textContent = "Thanks for your feedback.";
            } catch {
                given = false;
                button.classList.remove("selected");
                button.setAttribute("aria-pressed", "false");
                feedbackBar.querySelectorAll("button").forEach((item) => item.disabled = false);
                status.textContent = "Couldn't save feedback. Please try again.";
            }
        });
        feedbackBar.appendChild(button);
    });

    const status = document.createElement("span");
    status.className = "feedback-status";
    status.setAttribute("role", "status");
    feedbackBar.appendChild(status);
    return feedbackBar;
}

function createScheduleButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "schedule-demo";
    button.textContent = "Schedule a demo";
    button.addEventListener("click", openDemoView);
    return button;
}

function appendAssistantMessage(messageId, sources, question) {
    const message = document.createElement("div");
    message.className = "message bot-message";
    const content = document.createElement("div");
    content.className = "bot-content";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    content.appendChild(bubble);
    if (!isSmallTalk(question)) appendSourceLink(content, sources);
    const actions = document.createElement("div");
    actions.className = "answer-actions";
    if (messageId) actions.appendChild(createFeedbackBar(messageId));
    content.appendChild(actions);
    message.appendChild(content);
    chatBox.appendChild(message);

    scrollToLatest(true);
    return { bubble, message, actions };
}

function appendRetryMessage(question) {
    const message = document.createElement("div");
    message.className = "message bot-message";
    const content = document.createElement("div");
    content.className = "bot-content";
    const error = document.createElement("div");
    error.className = "error-message";
    error.setAttribute("role", "alert");
    error.textContent = "I couldn't get a response from Evie. Please check your connection and try again.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "retry-button";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
        message.remove();
        sendQuestion(question, { appendUser: false });
    });
    error.appendChild(document.createElement("br"));
    error.appendChild(retry);
    content.appendChild(error);
    message.appendChild(content);
    chatBox.appendChild(message);
    scrollToLatest(true);
}

function appendResetError() {
    const error = document.createElement("div");
    error.className = "error-message";
    error.setAttribute("role", "alert");
    error.textContent = "We couldn't start a new chat, so your message wasn't sent. Please try again.";
    chatBox.appendChild(error);
    scrollToLatest(true);
}

function showTyping() {
    if (typingElement) return;
    typingElement = document.createElement("div");
    typingElement.className = "typing-indicator";
    typingElement.setAttribute("role", "status");
    typingElement.setAttribute("aria-label", "Evie is typing");
    typingElement.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
    chatBox.appendChild(typingElement);
    scrollToLatest(true);
}

function hideTyping() {
    if (!typingElement) return;
    typingElement.remove();
    typingElement = null;
}

function updateInputState() {
    const hasText = userInput.value.trim().length > 0;
    sendButton.disabled = isProcessing || isResetting || !hasText;
    userInput.style.height = "auto";
    userInput.style.height = `${Math.min(userInput.scrollHeight, 100)}px`;
}

function showDemoError(message) {
    demoError.textContent = message;
    demoError.hidden = false;
}

function clearDemoError() {
    demoError.textContent = "";
    demoError.hidden = true;
}

function openDemoView(event) {
    demoReturnFocus = event?.currentTarget || document.activeElement;
    clearDemoError();
    demoSuccess.hidden = true;
    demoForm.hidden = false;
    setView("demo");
    document.getElementById("demo-name").focus();
}

function returnFromDemo() {
    setView(chatBox.children.length ? "chat" : "welcome");
    if (demoReturnFocus && !demoReturnFocus.closest("[hidden]")) {
        demoReturnFocus.focus();
    } else if (activeView === "chat") {
        userInput.focus();
    }
}

document.querySelectorAll(".schedule-demo").forEach((button) => {
    button.addEventListener("click", openDemoView);
});

document.querySelectorAll(".suggestion-button").forEach((button) => {
    button.addEventListener("click", () => {
        sendQuestion(button.dataset.question || "");
    });
});

backButton.addEventListener("click", returnFromDemo);

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendQuestion(userInput.value);
});
userInput.addEventListener("input", updateInputState);
userInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendQuestion(userInput.value);
    }
});

demoForm.addEventListener("input", clearDemoError);
demoForm.addEventListener("change", clearDemoError);
demoForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmittingDemo) return;
    clearDemoError();
    if (!demoForm.reportValidity()) return;
    if (!consentInput.checked) {
        showDemoError("Please check the consent box before requesting a demo.");
        consentInput.focus();
        return;
    }

    const requestGeneration = demoGeneration;
    const formData = new FormData(demoForm);
    const submission = {
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        organization: String(formData.get("organization") || "").trim(),
        message: String(formData.get("message") || "").trim(),
        consent: consentInput.checked === true
    };

    isSubmittingDemo = true;
    demoSubmit.disabled = true;
    demoSubmit.textContent = "Sending...";
    try {
        const response = await fetch("/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(submission)
        });
        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error("The contact service returned an invalid response.");
        }
        if (!response.ok || data.submitted !== true) {
            throw new Error("The contact request was not accepted.");
        }
        if (requestGeneration === demoGeneration) {
            demoForm.hidden = true;
            demoSuccess.hidden = false;
            demoSuccess.focus();
        }
    } catch {
        if (requestGeneration === demoGeneration) {
            showDemoError("We couldn't send your request right now. Please try again later.");
        }
    } finally {
        if (requestGeneration === demoGeneration) {
            isSubmittingDemo = false;
            demoSubmit.disabled = false;
            demoSubmit.textContent = "Request a demo";
        }
    }
});

async function sendQuestion(question, options = {}) {
    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || isProcessing) return;

    const requestGeneration = chatGeneration;
    isProcessing = true;
    updateInputState();

    let assistantMessage = null;
    let answerText = "";
    try {
        const sessionReady = await ensureServerSessionIsFresh();
        if (requestGeneration !== chatGeneration) return;
        if (!sessionReady) {
            setView("chat");
            appendResetError();
            return;
        }

        setView("chat");
        if (options.appendUser !== false) {
            appendUserMessage(cleanedQuestion);
            userInput.value = "";
        }
        showTyping();

        const controller = new AbortController();
        chatAbortController = controller;
        const response = await fetch(chatStreamUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                question: cleanedQuestion,
                session_id: chatSessionId || null
            }),
            signal: controller.signal
        });
        if (!response.ok || !response.body) {
            throw new Error("Chat request failed.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const processEvent = (eventText) => {
            if (requestGeneration !== chatGeneration) return;
            const line = eventText.split(/\r?\n/).find((item) => item.startsWith("data: "));
            if (!line) return;
            const payload = line.slice(6);
            if (payload === "[DONE]") return;
            const data = JSON.parse(payload);

            if (data.type === "meta") {
                chatSessionId = data.session_id || chatSessionId;
                if (chatSessionId) sessionStorage.setItem("evrostos-chat-session", chatSessionId);
                assistantMessage = appendAssistantMessage(data.message_id, data.sources, cleanedQuestion);
            } else if (data.type === "delta" && assistantMessage) {
                answerText += data.text;
                assistantMessage.bubble.replaceChildren(renderMarkdown(answerText));
                scrollToLatest();
            }
        };

        while (true) {
            const { value, done } = await reader.read();
            if (requestGeneration !== chatGeneration) break;
            buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() || "";
            events.forEach(processEvent);
            if (done) {
                if (buffer.trim()) processEvent(buffer);
                break;
            }
        }
        if (!assistantMessage || !answerText.trim()) {
            throw new Error("The chat response was empty.");
        }
        if (answerText.trim() === "The assistant is temporarily unavailable. Please try again shortly.") {
            throw new Error("The assistant is temporarily unavailable.");
        }
        if (isServiceRelatedAnswer(cleanedQuestion, answerText)) {
            chatBox.querySelectorAll(".answer-actions > .schedule-demo").forEach((button) => button.remove());
            assistantMessage.actions.insertBefore(createScheduleButton(), assistantMessage.actions.firstChild);
            scrollToLatest();
        }
    } catch {
        if (requestGeneration === chatGeneration) {
            assistantMessage?.message.remove();
            appendRetryMessage(cleanedQuestion);
        }
    } finally {
        if (requestGeneration === chatGeneration) {
            hideTyping();
            isProcessing = false;
            chatAbortController = null;
            updateInputState();
            userInput.focus();
        }
    }
}

updateInputState();

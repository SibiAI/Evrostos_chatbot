const launcher = document.getElementById("chat-launcher");
const overlay = document.getElementById("chat-overlay");
const closeButton = document.getElementById("close-chat");
const minimizeButton = document.getElementById("minimize-chat");
const aboutButton = document.getElementById("about-evie");
const contactUsButton = document.getElementById("contact-us");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendButton = document.getElementById("send-button");
const welcomeSection = document.getElementById("welcome-section");

const apiUrl = document.querySelector('meta[name="evrostos-chat-api"]')?.content || "/chat";
const chatStreamUrl = "/chat/stream";

let chatSessionId = sessionStorage.getItem("evrostos-chat-session");
if (!chatSessionId) {
    chatSessionId = (crypto.randomUUID ? crypto.randomUUID() : `session-${Date.now()}`);
    sessionStorage.setItem("evrostos-chat-session", chatSessionId);
}

let isProcessing = false;
let exploreShown = false;
let typingElement = null;

function setChatOpen(isOpen) {
    overlay.classList.toggle("active", isOpen);
    launcher.classList.toggle("hidden", isOpen);
    launcher.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("chat-open", isOpen);
    if (isOpen) {
        window.setTimeout(() => userInput.focus(), 220);
    }
}

launcher.addEventListener("click", () => setChatOpen(true));
closeButton.addEventListener("click", () => setChatOpen(false));
minimizeButton.addEventListener("click", () => setChatOpen(false));
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("active")) {
        setChatOpen(false);
    }
});

function shouldStickToBottom() {
    const distanceFromBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight;
    return distanceFromBottom < 90;
}

function scrollToLatest(force = false) {
    if (force || shouldStickToBottom()) {
        chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
    }
}

function escapeHtml(text) {
    const element = document.createElement("div");
    element.textContent = String(text);
    return element.innerHTML;
}

function getSourceTitle(url) {
    try {
        const path = new URL(url).pathname;
        const lastPart = path.split("/").filter(Boolean).pop();
        if (!lastPart) return "Evrostos Health";
        return lastPart.replace(/[-_]/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
    } catch {
        return "Evrostos Health";
    }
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
            const level = Math.min(heading[1].length, 3);
            const headingElement = document.createElement(`h${level}`);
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

function hideWelcome() {
    welcomeSection.hidden = true;
}

function appendUserMessage(text) {
    hideWelcome();
    const stick = shouldStickToBottom();
    const message = document.createElement("div");
    message.className = "message user-message";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.textContent = text;
    message.appendChild(bubble);
    chatBox.appendChild(message);
    if (stick) scrollToLatest(true);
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
        button.title = label;
        button.innerHTML = index === 0
            ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v10H3V10h4zm2 10V10l4-7c2 0 3 1 3 3v4h4l-1.5 7H9z"/></svg>'
            : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14V4H3v10h4zm2-10v10l4 7c2 0 3-1 3-3v-4h4l-1.5-7H9z"/></svg>';
        button.addEventListener("click", () => {
            if (given) return;
            given = true;
            feedbackBar.querySelectorAll("button").forEach((item) => item.disabled = true);
            button.disabled = false;
            button.classList.add("selected");
            status.textContent = "Thanks";
            if (messageId) {
                fetch("/feedback", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        message_id: messageId,
                        session_id: chatSessionId,
                        rating: index === 0 ? "helpful" : "not_helpful"
                    })
                }).catch(() => {});
            }
        });
        feedbackBar.appendChild(button);
    });

    const status = document.createElement("span");
    status.className = "feedback-status";
    feedbackBar.appendChild(status);
    return feedbackBar;
}

function appendBotMessage(text, options = {}) {
    hideWelcome();
    const stick = shouldStickToBottom();
    const message = document.createElement("div");
    message.className = "message bot-message";
    if (options.error) message.classList.add("error-message");

    const avatar = document.createElement("div");
    avatar.className = "bot-avatar";
    avatar.textContent = "E";
    avatar.setAttribute("aria-hidden", "true");

    const content = document.createElement("div");
    content.className = "bot-content";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.appendChild(renderMarkdown(text));
    content.appendChild(bubble);

    const sources = Array.isArray(options.sources) ? options.sources : [];
    const validSources = [];
    sources.forEach((source) => {
        const url = typeof source === "string" ? source : source?.url;
        const title = typeof source === "string" ? getSourceTitle(source) : (source?.title || getSourceTitle(url));
        try {
            const parsed = new URL(url);
            if (parsed.protocol === "https:" &&
                ["evrostoshealth.com", "www.evrostoshealth.com"].includes(parsed.hostname.toLowerCase()) &&
                !validSources.some((item) => item.url === parsed.href)) {
                validSources.push({ title, url: parsed.href, hostname: parsed.hostname });
            }
        } catch {
            // Ignore malformed source URLs.
        }
    });

    if (validSources.length) {
        const sourcesContainer = document.createElement("section");
        sourcesContainer.className = "sources";
        sourcesContainer.setAttribute("aria-label", "Sources");
        sourcesContainer.innerHTML = '<h3 class="sources-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16h16V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>Sources</h3>';
        const list = document.createElement("div");
        list.className = "source-list";

        validSources.forEach((source) => {
            const link = document.createElement("a");
            link.className = "source-item";
            link.href = source.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            const title = document.createElement("span");
            title.className = "source-title";
            title.textContent = source.title;
            const host = document.createElement("span");
            host.className = "source-host";
            host.textContent = source.hostname;
            link.append(title, host);
            list.appendChild(link);
        });
        sourcesContainer.appendChild(list);
        content.appendChild(sourcesContainer);
    }

    message.append(avatar, content);
    chatBox.appendChild(message);
    if (options.feedback) chatBox.appendChild(createFeedbackBar(options.messageId));
    if (stick) scrollToLatest(true);
    return content;
}

function showTyping() {
    if (typingElement) return;
    typingElement = document.createElement("div");
    typingElement.className = "typing-indicator";
    typingElement.setAttribute("role", "status");
    typingElement.setAttribute("aria-label", "Evie is typing");
    typingElement.innerHTML = '<div class="typing-bubble"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>';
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
    sendButton.disabled = isProcessing || !hasText;
    userInput.style.height = "auto";
    userInput.style.height = `${Math.min(userInput.scrollHeight, 120)}px`;
}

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

function isContactIntent(question) {
    return /\b(interest(?:ed)?|contact(?:\s+me|\s+the\s+team)?|get\s+in\s+touch|speak\s+with|talk\s+to\s+(?:someone|the\s+team|sales)|schedule\s+(?:a\s+)?(?:consultation|call|demo)|request\s+(?:a\s+)?(?:consultation|call|demo)|book\s+a\s+call)\b/i
        .test(question);
}

function appendContactForm(userMessage) {
    const existingForm = chatBox.querySelector(".contact-panel");
    if (existingForm) {
        existingForm.querySelector("input[name='name']").focus();
        scrollToLatest(true);
        return;
    }

    if (userMessage) appendUserMessage(userMessage);
    const content = appendBotMessage(
        "I can pass your request to the Evrostos Health team. Please share your contact details and how they can help.",
        { feedback: false }
    );
    const panel = document.createElement("section");
    panel.className = "contact-panel";
    panel.setAttribute("aria-label", "Contact Evrostos Health");
    panel.innerHTML = `
        <form class="contact-form">
            <label>
                Name
                <input name="name" type="text" maxlength="100" autocomplete="name" required>
            </label>
            <label>
                Email
                <input name="email" type="email" maxlength="254" autocomplete="email" required>
            </label>
            <label>
                Phone (optional)
                <input name="phone" type="tel" maxlength="32" autocomplete="tel">
            </label>
            <label>
                Organization (optional)
                <input name="organization" type="text" maxlength="120" autocomplete="organization">
            </label>
            <label>
                What are you interested in?
                <select name="area_of_interest">
                    <option value="">Select an area (optional)</option>
                    <option value="Remote Patient Monitoring">Remote Patient Monitoring</option>
                    <option value="Chronic Care Management">Chronic Care Management</option>
                    <option value="Revenue Cycle Management">Revenue Cycle Management</option>
                    <option value="Software and integrations">Software and integrations</option>
                    <option value="Other">Other</option>
                </select>
            </label>
            <label class="contact-message">
                How can we help?
                <textarea name="message" rows="3" maxlength="2000"
                          placeholder="Please don't include patient or medical information."
                          required></textarea>
            </label>
            <label class="contact-consent">
                <input name="consent" type="checkbox" required>
                I agree to store and share these contact details with Evrostos Health so the team can respond to my request.
            </label>
            <button class="contact-submit" type="submit">Send request</button>
            <p class="contact-error" role="alert"></p>
        </form>
    `;
    content.appendChild(panel);

    const form = panel.querySelector(".contact-form");
    const submit = panel.querySelector(".contact-submit");
    const error = panel.querySelector(".contact-error");
    form.querySelector("input[name='name']").focus();
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const formData = new FormData(form);
        const submission = {
            name: String(formData.get("name") || "").trim(),
            email: String(formData.get("email") || "").trim(),
            phone: String(formData.get("phone") || "").trim() || null,
            organization: String(formData.get("organization") || "").trim() || null,
            area_of_interest: String(formData.get("area_of_interest") || "").trim() || null,
            message: String(formData.get("message") || "").trim(),
            consent: formData.get("consent") === "on"
        };
        submit.disabled = true;
        submit.textContent = "Sending...";
        error.textContent = "";
        try {
            const response = await fetch("/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(submission)
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(typeof data.detail === "string"
                    ? data.detail
                    : `Request failed (${response.status}).`);
            }
            panel.remove();
            appendBotMessage(data.message || "Your contact request was received.", {
                feedback: false
            });
        } catch (requestError) {
            error.textContent = requestError.message
                || "Your request couldn't be sent. Please try again.";
        } finally {
            submit.disabled = false;
            submit.textContent = "Send request";
        }
    });
    scrollToLatest(true);
}

async function sendQuestion(question) {
    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || isProcessing) return;

    if (isContactIntent(cleanedQuestion)) {
        appendUserMessage(cleanedQuestion);
        userInput.value = "";
        updateInputState();
        appendContactForm();
        return;
    }

    isProcessing = true;
    appendUserMessage(cleanedQuestion);
    userInput.value = "";
    updateInputState();
    showTyping();

    try {
        const response = await fetch(chatStreamUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                question: cleanedQuestion,
                session_id: chatSessionId
            })
        });
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${response.status})`);
        }
        if (!response.body) throw new Error("Streaming is not supported.");

        hideTyping();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let botContent = null;
        let botBubble = null;
        let answerText = "";
        let messageId = null;

        while (true) {
            const { value, done } = await reader.read();
            buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
            const events = buffer.split("\n\n");
            buffer = events.pop() || "";

            for (const event of events) {
                const line = event.split("\n").find((item) => item.startsWith("data: "));
                if (!line) continue;
                const payload = line.slice(6);
                if (payload === "[DONE]") continue;

                const data = JSON.parse(payload);
                if (data.type === "meta") {
                    chatSessionId = data.session_id || chatSessionId;
                    sessionStorage.setItem("evrostos-chat-session", chatSessionId);
                    messageId = data.message_id;
                    botContent = appendBotMessage("", {
                        sources: Array.isArray(data.sources) ? data.sources : [],
                        feedback: true,
                        messageId
                    });
                    botBubble = botContent.querySelector(".message-bubble");
                } else if (data.type === "delta" && botBubble) {
                    answerText += data.text;
                    botBubble.replaceChildren(renderMarkdown(answerText));
                    scrollToLatest();
                }
            }
            if (done) break;
        }
    } catch (error) {
        appendBotMessage(
            "I couldn't connect to Evie right now. Please check your connection and try again.",
            { error: true, feedback: false }
        );
        console.error("Chat request failed:", error);
    } finally {
        hideTyping();
        isProcessing = false;
        updateInputState();
        userInput.disabled = false;
        userInput.focus();
    }
}

aboutButton.addEventListener("click", () => {
    if (exploreShown) {
        userInput.focus();
        return;
    }
    exploreShown = true;
    const content = appendBotMessage(
        "Hello, I'm Evie. I can help you understand Evrostos Health services, remote patient monitoring, chronic care management, revenue cycle management, and provider support. Try a suggested question to get started.",
        { feedback: false }
    );
    const promptList = document.createElement("div");
    promptList.className = "message-suggestions";
    promptList.setAttribute("aria-label", "Suggested questions");
    [
        "What services does Evrostos provide?",
        "Tell me about remote patient monitoring",
        "How can Evrostos support healthcare providers?",
        "Contact the Evrostos team"
    ].forEach((question) => {
        const prompt = document.createElement("button");
        prompt.type = "button";
        prompt.className = "prompt-chip";
        prompt.textContent = question;
        prompt.addEventListener("click", () => {
            if (!isProcessing) sendQuestion(question);
        });
        promptList.appendChild(prompt);
    });
    content.appendChild(promptList);
});

document.querySelectorAll(".suggestion-card").forEach((button) => {
    button.addEventListener("click", () => {
        if (!isProcessing) sendQuestion(button.dataset.question || "");
    });
});

contactUsButton.addEventListener("click", () => {
    appendContactForm("I'd like to contact the Evrostos team.");
});

updateInputState();

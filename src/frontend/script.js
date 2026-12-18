const launcher = document.getElementById("chat-launcher");
const overlay = document.getElementById("chat-overlay");
const closeButton = document.getElementById("close-chat");
const minimizeButton = document.getElementById("minimize-chat");
const aboutButton = document.getElementById("about-evie");
const customerLookupButton = document.getElementById("customer-lookup");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendButton = document.getElementById("send-button");
const welcomeSection = document.getElementById("welcome-section");

const apiUrl = document.querySelector('meta[name="evrostos-chat-api"]')?.content || "/chat";
const customerApiUrl = document.querySelector('meta[name="evrostos-customer-api"]')?.content || "/customer/lookup";
const customerUpdateApiUrl = document.querySelector('meta[name="evrostos-customer-update-api"]')?.content || "/customer/update";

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

function createFeedbackBar() {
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
    if (options.feedback) chatBox.appendChild(createFeedbackBar());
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

function isCustomerDetailsRequest(question) {
    const normalized = question
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    return /\b(?:can|could|may)\s+i\s+(?:get|see|view|check|access)\s+(?:my|the)\s+(?:account\s+)?(?:details|information|info|profile|account)\b/.test(normalized)
        || /\b(?:show|find|look up|retrieve|check)\s+(?:my|the)\s+(?:account\s+)?(?:details|information|info|profile|account)\b/.test(normalized)
        || /\bmy\s+(?:account\s+)?(?:details|profile)\b/.test(normalized);
}

async function sendQuestion(question) {
    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || isProcessing) return;

    if (isCustomerDetailsRequest(cleanedQuestion)) {
        userInput.value = "";
        updateInputState();
        appendLookupPanel(cleanedQuestion);
        return;
    }

    isProcessing = true;
    appendUserMessage(cleanedQuestion);
    userInput.value = "";
    updateInputState();
    showTyping();

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: cleanedQuestion })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${response.status})`);
        }
        appendBotMessage(data.answer || "I couldn't generate an answer. Please try again.", {
            sources: Array.isArray(data.sources) ? data.sources : [],
            feedback: true
        });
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
        "How can Evrostos support healthcare providers?"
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

function appendCustomerCard(customer, verification) {
    const content = appendBotMessage("The account details match your registered contact and date of birth.", {
        feedback: false
    });
    const card = document.createElement("section");
    card.className = "customer-card";
    card.setAttribute("aria-label", "Customer account summary");
    card.innerHTML = `
        <div class="customer-card__header">
            <div class="customer-card__identity">
                <img class="customer-image" alt="" hidden>
                <span class="customer-card__title"></span>
            </div>
            <span class="customer-status"></span>
        </div>
        <div class="customer-card__grid"></div>
        <div class="customer-card__actions">
            <button type="button" class="customer-edit-button">Edit profile</button>
        </div>
        <form class="customer-edit-form" hidden>
            <div class="customer-edit-grid"></div>
            <div class="customer-card__actions">
                <button type="button" class="customer-cancel-button">Cancel</button>
                <button type="submit" class="customer-save-button">Save changes</button>
            </div>
        </form>
        <p class="customer-edit-status" role="status" aria-live="polite"></p>
    `;
    const image = card.querySelector(".customer-image");
    const title = card.querySelector(".customer-card__title");
    const status = card.querySelector(".customer-status");
    const grid = card.querySelector(".customer-card__grid");
    const editButton = card.querySelector(".customer-edit-button");
    const editForm = card.querySelector(".customer-edit-form");
    const editGrid = card.querySelector(".customer-edit-grid");
    const saveButton = card.querySelector(".customer-save-button");
    const editStatus = card.querySelector(".customer-edit-status");
    const profileFields = [
        ["Customer ID", "id"],
        ["Email", "email"],
        ["Country code", "country_code"],
        ["Phone number", "phone_number"],
        ["Gender", "gender"],
        ["Date of birth", "dob"],
        ["User type", "user_type"],
        ["Availability", "is_available"]
    ];

    profileFields.forEach(([label]) => {
        const field = document.createElement("div");
        field.className = "customer-field";
        const fieldLabel = document.createElement("span");
        fieldLabel.className = "customer-label";
        fieldLabel.textContent = label;
        const fieldValue = document.createElement("span");
        fieldValue.className = "customer-value";
        field.append(fieldLabel, fieldValue);
        grid.appendChild(field);
    });

    const editableFields = [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "phone_number", label: "Phone number", type: "tel", required: true },
        { key: "gender", label: "Gender", type: "text", required: true },
        { key: "dob", label: "Date of birth", type: "date", required: true },
        { key: "profile_image", label: "Profile image URL", type: "url", required: false }
    ];
    const inputs = new Map();
    editableFields.forEach((field) => {
        const wrapper = document.createElement("div");
        wrapper.className = "customer-edit-field";
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.id = `customer-edit-${field.key}`;
        input.name = field.key;
        input.type = field.type;
        input.required = field.required;
        label.htmlFor = input.id;
        label.textContent = field.label;
        wrapper.append(label, input);
        editGrid.appendChild(wrapper);
        inputs.set(field.key, input);
    });

    let currentProfile = { ...customer };
    const displayValue = (value) => (
        value === null || value === undefined || String(value).trim() === ""
            ? "Not provided"
            : String(value)
    );

    function renderProfile() {
        title.textContent = currentProfile.name || "Customer profile";
        status.textContent = `Status: ${displayValue(currentProfile.status)}`;
        profileFields.forEach(([, key], index) => {
            grid.querySelectorAll(".customer-value")[index].textContent =
                displayValue(currentProfile[key]);
        });
        const imageUrlValue = currentProfile.image;
        if (typeof imageUrlValue === "string" && imageUrlValue.trim()) {
            try {
                const imageUrl = new URL(imageUrlValue, window.location.origin);
                if (imageUrl.protocol === "https:" || imageUrl.origin === window.location.origin) {
                    image.src = imageUrl.href;
                    image.alt = currentProfile.name
                        ? `${currentProfile.name} profile image`
                        : "Customer profile image";
                    image.hidden = false;
                    return;
                }
            } catch {
                // Ignore unusable image values from customer data.
            }
        }
        image.removeAttribute("src");
        image.alt = "";
        image.hidden = true;
    }

    editButton.addEventListener("click", () => {
        editableFields.forEach((field) => {
            const value = currentProfile[field.key]
                ?? (field.key === "profile_image" ? currentProfile.image : "");
            inputs.get(field.key).value = field.key === "dob"
                ? String(value).slice(0, 10)
                : String(value || "");
        });
        editStatus.textContent = "";
        editForm.hidden = false;
        editButton.hidden = true;
        inputs.get("name").focus();
    });

    card.querySelector(".customer-cancel-button").addEventListener("click", () => {
        editForm.hidden = true;
        editButton.hidden = false;
        editStatus.textContent = "";
    });

    editForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const updates = {};
        editableFields.forEach((field) => {
            const value = inputs.get(field.key).value.trim();
            const original = field.key === "profile_image"
                ? currentProfile.image
                : currentProfile[field.key];
            if (value !== String(original || "")) {
                updates[field.key] = value;
            }
        });

        if (Object.keys(updates).length === 0) {
            editStatus.textContent = "There are no changes to save.";
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
        editStatus.textContent = "";
        try {
            const response = await fetch(customerUpdateApiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    query: verification.query,
                    dob: verification.dob,
                    updates
                })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(typeof data.detail === "string"
                    ? data.detail
                    : `Update failed (${response.status}).`);
            }
            if (!data.found || !data.customer) {
                throw new Error("We couldn't verify the account again. Please look it up and retry.");
            }

            currentProfile = data.customer;
            verification.query = verification.query.includes("@")
                ? currentProfile.email
                : currentProfile.phone_number;
            verification.dob = currentProfile.dob;
            renderProfile();
            editForm.hidden = true;
            editButton.hidden = false;
            editStatus.textContent = "Profile updated.";
        } catch (error) {
            editStatus.setAttribute("role", "alert");
            editStatus.textContent = error.message || "The profile could not be updated.";
            console.error("Customer profile update failed:", error);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save changes";
        }
    });

    renderProfile();
    content.appendChild(card);
    scrollToLatest(true);
}

function appendLookupPanel(userMessage) {
    const existingPanel = chatBox.querySelector(".lookup-panel");
    if (existingPanel) {
        existingPanel.querySelector(".lookup-input").focus();
        scrollToLatest(true);
        return;
    }

    appendUserMessage(userMessage || "I'd like to look up a customer account.");
    const content = appendBotMessage(
        "Enter the registered email address or phone number and date of birth. Evie will show profile details only when both checks match the customer data.",
        { feedback: false }
    );
    const panel = document.createElement("div");
    panel.className = "lookup-panel";
    panel.innerHTML = `
        <h3>Customer lookup</h3>
        <p>For privacy, verify the registered date of birth along with the email or phone number.</p>
        <form class="lookup-form" novalidate>
            <label class="sr-only" for="customer-query">Registered email or phone</label>
            <input class="lookup-input" id="customer-query" name="query" type="text"
                   placeholder="Email or phone number" autocomplete="off" required>
            <label class="sr-only" for="customer-dob">Date of birth</label>
            <input class="lookup-input" id="customer-dob" name="dob" type="date" required>
            <button class="lookup-submit" type="submit">Look up</button>
        </form>
        <p class="lookup-error" role="alert"></p>
    `;
    content.appendChild(panel);

    const form = panel.querySelector(".lookup-form");
    const input = panel.querySelector(".lookup-input");
    const dobInput = panel.querySelector("#customer-dob");
    const submit = panel.querySelector(".lookup-submit");
    const error = panel.querySelector(".lookup-error");
    input.focus();

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const query = input.value.trim();
        const dob = dobInput.value;
        error.classList.remove("visible");

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phonePattern = /^[+\d][\d\s().-]{6,}$/;
        if (!emailPattern.test(query) && !phonePattern.test(query)) {
            error.textContent = "Enter a valid registered email address or phone number.";
            error.classList.add("visible");
            input.focus();
            return;
        }
        if (!dob) {
            error.textContent = "Enter the date of birth registered on the account.";
            error.classList.add("visible");
            dobInput.focus();
            return;
        }

        submit.disabled = true;
        submit.textContent = "Looking up...";
        try {
            const response = await fetch(customerApiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query, dob })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(typeof data.detail === "string" ? data.detail : "Lookup could not be completed.");
            }
            if (!data.found) {
                error.textContent = "We couldn't verify an account with those details. Check them and try again.";
                error.classList.add("visible");
                input.select();
                return;
            }
            panel.remove();
            appendCustomerCard(data.customer || {}, { query, dob });
        } catch (requestError) {
            error.textContent = requestError.message === "Customer lookup is temporarily unavailable."
                ? requestError.message
                : "The lookup service is unavailable. Please try again shortly.";
            error.classList.add("visible");
            console.error("Customer lookup failed:", requestError);
        } finally {
            submit.disabled = false;
            submit.textContent = "Look up";
        }
    });
    scrollToLatest(true);
}

customerLookupButton.addEventListener("click", () => appendLookupPanel());
updateInputState();

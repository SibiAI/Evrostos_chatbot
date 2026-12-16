
const launcher = document.getElementById("chat-launcher");
const overlay = document.getElementById("chat-overlay");
const closeButton = document.getElementById("close-chat");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendButton = document.getElementById("send-button");
const micButton = document.getElementById("mic-button");
const welcomeSection = document.getElementById("welcome-section");
const apiUrl = document.querySelector('meta[name="evrostos-chat-api"]')?.content
    || "/chat";

// Speech recognition setup (Web Speech API)
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => {
        isListening = true;
        micButton.classList.add("listening");
        micButton.setAttribute("aria-pressed", "true");
        micButton.title = "Click to stop listening";
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        userInput.value = transcript;
        userInput.focus();
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        if (event.error === "not-allowed") {
            userInput.placeholder = "Microphone access denied. Type your question instead.";
        } else if (event.error === "no-speech") {
            // User didn't speak — just stop listening silently
        } else if (event.error === "audio-capture") {
            userInput.placeholder = "No microphone found. Type your question instead.";
        } else if (event.error === "network") {
            userInput.placeholder = "Speech service unavailable. Type your question instead.";
        }
        stopListening();
    };

    recognition.onend = () => {
        stopListening();
    };
} else {
    micButton.style.display = "none";
}

function startListening() {
    if (!recognition || isListening || sendButton.disabled) return;
    try {
        recognition.start();
    } catch (error) {
        console.error("Failed to start speech recognition:", error);
        stopListening();
    }
}

function stopListening() {
    isListening = false;
    micButton.classList.remove("listening");
    micButton.setAttribute("aria-pressed", "false");
    micButton.title = "Click to speak";
    if (recognition) {
        try { recognition.stop(); } catch { /* ignore */ }
    }
}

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
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("active")) {
        setChatOpen(false);
    }
});

function scrollToLatest() {
    chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
}

function addMessage(message, className) {
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${className}`;

    if (className === "bot-message") {
        const avatar = document.createElement("div");
        avatar.className = "bot-avatar";
        avatar.textContent = "E";
        avatar.setAttribute("aria-hidden", "true");
        const bubble = document.createElement("div");
        bubble.className = "message-bubble";
        bubble.textContent = message;
        messageDiv.append(avatar, bubble);
        return attachMessage(messageDiv, bubble);
    }

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.textContent = message;
    messageDiv.appendChild(bubble);
    return attachMessage(messageDiv, bubble);
}

function attachMessage(messageDiv, bubble) {
    chatBox.appendChild(messageDiv);
    scrollToLatest();
    return bubble;
}

function addLoadingMessage() {
    const messageDiv = document.createElement("div");
    messageDiv.className = "message bot-message loading-message";
    messageDiv.innerHTML =
        '<div class="bot-avatar" aria-hidden="true">E</div>' +
        '<div class="message-bubble"><span class="loading-dots">' +
        '<span></span><span></span><span></span></span></div>';
    chatBox.appendChild(messageDiv);
    scrollToLatest();
    return messageDiv;
}

function getSourceTitle(url) {
    try {
        const path = new URL(url).pathname;
        const lastPart = path.split("/").filter(Boolean).pop();
        if (!lastPart) return "Evrostos Health";
        return lastPart.replace(/[-_]/g, " ")
            .replace(/\b\w/g, (character) => character.toUpperCase());
    } catch {
        return "Evrostos Health";
    }
}

function addSources(parentElement, sources) {
    if (!Array.isArray(sources) || sources.length === 0) return;

    const sourceSection = document.createElement("div");
    sourceSection.className = "source-section";
    const heading = document.createElement("p");
    heading.className = "source-heading";
    heading.textContent = "Sources";
    sourceSection.appendChild(heading);

    sources.forEach((source) => {
        const url = typeof source === "string" ? source : source.url;
        const title = typeof source === "string"
            ? getSourceTitle(source)
            : (source.title || getSourceTitle(url));

        try {
            const parsedUrl = new URL(url);
            if (parsedUrl.protocol !== "https:") return;
            if (!["evrostoshealth.com", "www.evrostoshealth.com"]
                .includes(parsedUrl.hostname.toLowerCase())) return;

            const link = document.createElement("a");
            link.href = parsedUrl.href;
            link.textContent = title;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "source-link";
            sourceSection.appendChild(link);
        } catch (error) {
            console.warn("Invalid source URL:", url);
        }
    });

    if (sourceSection.querySelector("a")) {
        parentElement.appendChild(sourceSection);
    }
}

async function sendQuestion(question) {
    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || sendButton.disabled) return;

    welcomeSection.hidden = true;
    addMessage(cleanedQuestion, "user-message");
    sendButton.disabled = true;
    userInput.disabled = true;
    const loading = addLoadingMessage();

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: cleanedQuestion })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const apiError = new Error(
                typeof data.detail === "string"
                    ? data.detail
                    : `Request failed (${response.status})`
            );
            apiError.name = "ApiResponseError";
            throw apiError;
        }

        loading.remove();
        const bubble = addMessage(
            data.answer || "I couldn't generate an answer. Please try again.",
            "bot-message"
        );
        addSources(bubble, data.sources);
    } catch (error) {
        loading.remove();
        const errorMessage = error.name === "ApiResponseError"
            ? error.message
            : "Sorry, we couldn't connect to the Evrostos assistant right now. " +
              "Please try again shortly.";
        addMessage(
            errorMessage,
            "bot-message error-message"
        );
        console.error("Chatbot error:", error);
    } finally {
        sendButton.disabled = false;
        userInput.disabled = false;
        userInput.value = "";
        userInput.focus();
    }
}

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendQuestion(userInput.value);
});

micButton.addEventListener("click", () => {
    if (isListening) {
        stopListening();
    } else {
        startListening();
    }
});

document.querySelectorAll(".suggestion").forEach((button) => {
    button.addEventListener("click", () => sendQuestion(button.textContent));
});

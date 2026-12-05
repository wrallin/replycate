(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const widgetId = params.get("widget");
  if (!widgetId || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(widgetId)) return;

  const parentOrigin = params.get("parent");
  const title = params.get("title")?.trim().slice(0, 60) || "Support";
  const sessionKey = `allied-chat:${parentOrigin}:${widgetId}`;
  const launcher = document.getElementById("launcher");
  const chat = document.getElementById("chat");
  const close = document.getElementById("close");
  const history = document.getElementById("history");
  const welcome = document.getElementById("welcome");
  const composer = document.getElementById("composer");
  const input = document.getElementById("message");
  const send = document.getElementById("send");
  const reset = document.getElementById("reset");
  const feedback = document.getElementById("status");
  document.getElementById("chat-title").textContent = title;
  document.title = `${title} chat`;

  try {
    const css = new URL(params.get("css"));
    if (css.protocol === "https:" || (css.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(css.hostname))) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = css.href;
      document.head.append(stylesheet);
    }
  } catch { /* The default styles are already included. */ }

  function loadSession() {
    try {
      const token = sessionStorage.getItem(sessionKey);
      return token && /^[\w-]{43}$/.test(token) ? token : null;
    } catch { return null; }
  }

  function storeSession(token) {
    sessionToken = token;
    try {
      if (token) sessionStorage.setItem(sessionKey, token);
      else sessionStorage.removeItem(sessionKey);
    } catch { /* The open widget can keep using its in-memory session. */ }
  }

  let sessionToken = loadSession();
  let busy = false;
  let historyLoaded = !sessionToken;
  let sessionEnded = false;

  async function request(path, { method = "GET", content, token } = {}) {
    const response = await fetch(`/api/widget${path}`, {
      method,
      credentials: "omit",
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(content !== undefined && { "Content-Type": "application/json" }),
      },
      ...(content !== undefined && { body: JSON.stringify({ content }) }),
      signal: AbortSignal.timeout(180_000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(result?.error || "Chat is unavailable. Please try again.");
      error.status = response.status;
      error.code = result?.code;
      throw error;
    }
    if (result === null) throw new Error("Chat is unavailable. Please try again.");
    return result;
  }

  function syncComposer() {
    send.disabled = busy || sessionEnded || !input.value.trim();
    input.readOnly = busy || sessionEnded;
    composer.setAttribute("aria-busy", String(busy));
  }

  function setStatus(message = "") {
    feedback.hidden = !message;
    feedback.textContent = message;
  }

  function showError(error) {
    if (error.status === 401 || error.code === "SESSION_LIMIT") {
      sessionEnded = true;
      reset.hidden = false;
    }
    const message = error instanceof TypeError || error.name === "TimeoutError"
      ? "Couldn’t reach the chat. Please try again."
      : error.message;
    setStatus(message);
  }

  function addMessage({ role, content }) {
    const bubble = document.createElement("p");
    const isUser = role === "USER";
    bubble.className = `allied-chat-message${isUser ? " allied-chat-message--user" : ""}`;
    const label = document.createElement("span");
    label.className = "allied-chat-sr-only";
    label.textContent = isUser ? "You: " : `${title}: `;
    bubble.append(label, document.createTextNode(content));
    welcome.remove();
    history.append(bubble);
    history.scrollTop = history.scrollHeight;
    return bubble;
  }

  async function refreshHistory() {
    const messages = await request("/messages", { token: sessionToken });
    history.replaceChildren(welcome);
    for (const message of messages) addMessage(message);
    historyLoaded = true;
  }

  async function restoreHistory() {
    busy = true;
    syncComposer();
    setStatus("Loading conversation…");
    try {
      await refreshHistory();
      setStatus();
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      syncComposer();
    }
  }

  function showChat(open) {
    chat.hidden = !open;
    launcher.hidden = open;
    launcher.setAttribute("aria-expanded", String(open));
    if (window.parent !== window && parentOrigin) {
      window.parent.postMessage({ type: "allied-chat:resize", open }, parentOrigin);
    }
    if (open) {
      if (!busy && !sessionEnded && !historyLoaded) void restoreHistory();
      close.focus();
    } else launcher.focus();
  }

  launcher.addEventListener("click", () => showChat(true));
  close.addEventListener("click", () => showChat(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !chat.hidden) showChat(false);
  });
  input.addEventListener("input", syncComposer);
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!send.disabled) composer.requestSubmit();
    }
  });
  reset.addEventListener("click", () => {
    storeSession(null);
    sessionEnded = false;
    historyLoaded = true;
    history.replaceChildren(welcome);
    reset.hidden = true;
    setStatus();
    syncComposer();
    input.focus();
  });

  composer.addEventListener("submit", async event => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content || busy || sessionEnded) return;
    busy = true;
    setStatus("Connecting…");
    syncComposer();
    let pending;
    try {
      if (!sessionToken) {
        const { token } = await request(`/${widgetId}/sessions`, { method: "POST" });
        storeSession(token);
      } else if (!historyLoaded) await refreshHistory();

      input.value = "";
      pending = addMessage({ role: "USER", content });
      pending.classList.add("allied-chat-message--pending");
      setStatus(`${title} is replying…`);
      const { user, assistant } = await request("/messages", { method: "POST", token: sessionToken, content });
      pending.remove();
      addMessage(user);
      addMessage(assistant);
      setStatus();
    } catch (error) {
      pending?.remove();
      if (!history.children.length) history.append(welcome);
      input.value = content;
      if (error.status === 409) {
        historyLoaded = false;
        await restoreHistory();
        if (historyLoaded) setStatus("Conversation updated. Review the latest replies before sending again.");
      } else showError(error);
    } finally {
      busy = false;
      syncComposer();
      if (!chat.hidden && !sessionEnded) input.focus();
    }
  });

  syncComposer();
})();

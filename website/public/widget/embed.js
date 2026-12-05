(() => {
  const script = document.currentScript;
  const widgetId = script?.dataset.widget;
  if (!widgetId || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(widgetId)) return;

  const frameId = `allied-chat-widget-${widgetId}`;
  const frameUrl = new URL("./frame.html", script.src);
  const title = script.dataset.title?.trim().slice(0, 60) || "Support";
  const params = new URLSearchParams({ widget: widgetId, parent: window.location.origin, title });
  if (script.dataset.css) {
    try {
      const css = new URL(script.dataset.css, document.baseURI);
      if (css.protocol === "https:" || (css.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(css.hostname))) {
        params.set("css", css.href);
      }
    } catch { /* The default styles are already included. */ }
  }
  frameUrl.hash = params.toString();

  function mount() {
    if (document.getElementById(frameId)) return;
    const frame = document.createElement("iframe");
    frame.id = frameId;
    frame.title = `${title} chat`;
    frame.src = frameUrl.href;
    frame.referrerPolicy = "no-referrer";
    frame.sandbox = "allow-scripts allow-same-origin allow-forms";
    Object.assign(frame.style, {
      position: "fixed", right: "max(12px, env(safe-area-inset-right))", bottom: "max(12px, env(safe-area-inset-bottom))",
      border: "0", display: "block", background: "transparent", zIndex: "2147483000", colorScheme: "light",
      margin: "0", padding: "0",
    });

    // Keep host-page iframe rules from overriding the widget's size.
    frame.style.setProperty("min-width", "0", "important");
    frame.style.setProperty("min-height", "0", "important");
    frame.style.setProperty("max-width", "none", "important");
    frame.style.setProperty("max-height", "none", "important");

    function resize(open) {
      frame.style.setProperty("width", open ? "min(430px, calc(100vw - 24px))" : "76px", "important");
      frame.style.setProperty("height", open ? "min(660px, calc(100dvh - 24px))" : "76px", "important");
    }

    window.addEventListener("message", event => {
      if (event.origin !== frameUrl.origin || event.source !== frame.contentWindow) return;
      if (event.data?.type === "allied-chat:resize" && typeof event.data.open === "boolean") resize(event.data.open);
    });
    resize(false);
    document.body.append(frame);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();

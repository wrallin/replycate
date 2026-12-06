"use client";

import { useEffect, useRef, useState } from "react";
import { updateWidgetSettings } from "../../../../../api/connections/client";
import type { getWidgetSettings } from "../../../../../api/connections/server";
import { Modal } from "../../../../components/modal";
import { Button } from "../../../../components/ui/button";
import { Textarea } from "../../../../components/ui/field";
import styles from "./connect.module.css";

export function WidgetSettings({ projectId, initialSettings }: { projectId: number; initialSettings: NonNullable<Awaited<ReturnType<typeof getWidgetSettings>>["data"]> }) {
  const [settings, setSettings] = useState(initialSettings);
  const [origin, setOrigin] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const embedField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setOrigin(window.location.origin), []);

  const embed = origin && settings.widgetId
    ? `<script defer\n  src="${origin}/widget/embed.js"\n  data-widget="${settings.widgetId}"></script>`
    : "";

  async function setEnabled(enabled: boolean) {
    if (pending) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await updateWidgetSettings(projectId, enabled);
      if (result.error) throw result.error;
      setSettings(result.data);
      setConfirmDisable(false);
      setNotice(enabled ? "Widget enabled." : "Widget disabled.");
    } catch {
      setError("Couldn’t update the widget. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function copyEmbed() {
    setError("");
    try {
      await navigator.clipboard.writeText(embed.replace(/\n\s*/g, " "));
      setNotice("Embed script copied.");
    } catch {
      setNotice("");
      embedField.current?.focus();
      embedField.current?.select();
      setError("Clipboard unavailable. Copy the selected script manually.");
    }
  }

  return (
    <section className={styles.section} aria-labelledby="widget-heading">
      <div className={styles.widgetHeading}>
        <h3 id="widget-heading">Website widget</h3>
        {settings.enabled && <Button type="button" size="compact" disabled={pending} onClick={() => {
          setError("");
          setConfirmDisable(true);
        }}>Disable widget</Button>}
      </div>
      {settings.enabled ? (
        <>
          <p>Paste this script into your site’s HTML. The widget uses your deployed chatbot.</p>
          {/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin) && (
            <p className="subtle">This script is for local testing. Open Connect on your public deployment to copy a script your visitors can reach.</p>
          )}
          <label htmlFor="widget-embed">Embed script</label>
          <Textarea id="widget-embed" ref={embedField} className={styles.secretValue} readOnly rows={3}
            spellCheck={false} value={embed} />
          <div className={styles.actions}>
            <Button type="button" variant="primary" disabled={!embed || pending} onClick={copyEmbed}>Copy embed script</Button>
          </div>
          <details className={styles.customize}>
            <summary>Customize the widget</summary>
            <p>Add <code>data-title="Customer support"</code> to change the title. To apply your own stylesheet, add <code>data-css="/chat.css"</code> and serve that file from your site.</p>
            <pre className={styles.example} tabIndex={0} aria-label="Example widget styles"><code>{`:root {
  --allied-chat-accent: #385456;
  --allied-chat-accent-text: #fff;
  --allied-chat-radius: 12px;
  --allied-chat-font: system-ui, sans-serif;
}`}</code></pre>
            <a className="auth-switch" href="/widget/widget.css" target="_blank" rel="noreferrer">View default styles and class names</a>
          </details>
        </>
      ) : (
        <>
          <p>Give visitors a chat button with one script tag. The widget uses your deployed chatbot.</p>
          <div className={styles.actions}>
            <Button type="button" variant="primary" disabled={pending} onClick={() => void setEnabled(true)}>
              {pending ? "Enabling…" : "Enable widget"}
            </Button>
          </div>
        </>
      )}
      <p className={styles.notice} role="status">{notice}</p>
      {!confirmDisable && error && <p className="error-text" role="alert">{error}</p>}
      {confirmDisable && (
        <Modal title="Disable website widget?" onClose={() => {
          if (!pending) {
            setConfirmDisable(false);
            setError("");
          }
        }}>
          <div className={styles.section}>
            <p>Visitors will lose access to their widget sessions immediately.</p>
            {error && <p className="error-text" role="alert">{error}</p>}
            <div className={styles.actions}>
              <Button type="button" data-autofocus disabled={pending} onClick={() => {
                setConfirmDisable(false);
                setError("");
              }}>Cancel</Button>
              <Button type="button" variant="danger" disabled={pending} onClick={() => void setEnabled(false)}>
                {pending ? "Disabling…" : "Disable widget"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

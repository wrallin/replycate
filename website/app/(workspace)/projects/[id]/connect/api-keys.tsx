"use client";

import { useRef, useState, type FormEvent } from "react";
import { issueApiKey, revokeApiKey } from "../../../../../api/connections/client";
import type { getApiKeys } from "../../../../../api/connections/server";
import { Modal } from "../../../../components/modal";
import { Button } from "../../../../components/ui/button";
import { Input, Select } from "../../../../components/ui/field";
import styles from "./connect.module.css";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function ApiKeys({ initialKeys }: { initialKeys: NonNullable<Awaited<ReturnType<typeof getApiKeys>>["data"]> }) {
  const [keys, setKeys] = useState(initialKeys);
  const [issued, setIssued] = useState<Awaited<ReturnType<typeof issueApiKey>>["data"]>(null);
  const [revokeId, setRevokeId] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copyError, setCopyError] = useState("");
  const secretInput = useRef<HTMLInputElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);

  async function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || issued) return;
    const ttl = Number(new FormData(event.currentTarget).get("ttl"));
    setPending(true);
    setNotice("");
    setError("");
    try {
      const result = await issueApiKey(ttl);
      if (result.error) throw result.error;
      const { id, expiresAt, apiKey } = result.data;
      setKeys(previous => [{ id, expiresAt }, ...previous]);
      setIssued({ id, expiresAt, apiKey });
      setNotice("API key created.");
    } catch {
      setError("Couldn’t create an API key. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function copyKey() {
    if (!issued) return;
    setCopyError("");
    try {
      await navigator.clipboard.writeText(issued.apiKey);
      setNotice("API key copied.");
    } catch {
      setNotice("");
      secretInput.current?.focus();
      secretInput.current?.select();
      setCopyError("Clipboard unavailable. Copy the selected key manually.");
    }
  }

  async function revokeKey() {
    if (pending || revokeId === null) return;
    setPending(true);
    setNotice("");
    setError("");
    try {
      const result = await revokeApiKey(revokeId);
      if (result.error && result.status !== 404) throw result.error;
      setKeys(previous => previous.filter(key => key.id !== revokeId));
      if (issued?.id === revokeId) {
        setIssued(null);
        setCopyError("");
      }
      setRevokeId(null);
      setNotice(`API key #${revokeId} revoked.`);
      requestAnimationFrame(() => createButton.current?.focus());
    } catch {
      setError("Couldn’t revoke the API key. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={styles.section} aria-labelledby="api-keys-heading">
      <h3 id="api-keys-heading">API keys</h3>
      <p className="subtle">Keys grant access to all production chats in your account. Store them on your server.</p>
      <form className={styles.actions} method="post" onSubmit={createKey}>
        <label className={styles.expiry}>
          <span>Expires in</span>
          <Select name="ttl" defaultValue="30" disabled={pending || issued !== null}>
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="0">No expiration</option>
          </Select>
        </label>
        <Button ref={createButton} type="submit" variant="primary" disabled={pending || issued !== null}>
          {pending && revokeId === null ? "Creating…" : "Create API key"}
        </Button>
      </form>
      {issued && (
        <div className={styles.secret}>
          <label htmlFor="new-api-key">API key #{issued.id}</label>
          <p className="subtle" id="new-api-key-help">Copy this secret now. It is shown only once.</p>
          <Input id="new-api-key" ref={secretInput} className={styles.secretValue} readOnly spellCheck={false}
            autoComplete="off" value={issued.apiKey} aria-describedby="new-api-key-help" />
          <div className={styles.actions}>
            <Button type="button" size="compact" onClick={copyKey}>Copy key</Button>
            <Button type="button" variant="ghost" size="compact" onClick={() => {
              setIssued(null);
              setCopyError("");
              setNotice("");
              requestAnimationFrame(() => createButton.current?.focus());
            }}>Done</Button>
          </div>
          {copyError && <p className="error-text" role="alert">{copyError}</p>}
        </div>
      )}
      {keys.length === 0 ? <p className="subtle">No API keys yet.</p> : (
        <ul className={styles.keys} aria-label="API keys">
          {keys.map(key => (
            <li className={styles.key} key={key.id}>
              <div>
                <strong>Key #{key.id}</strong>
                <p className="subtle">{key.expiresAt ? (
                  <>Expires <time dateTime={key.expiresAt}>{dateFormat.format(new Date(key.expiresAt))} UTC</time></>
                ) : "No expiration"}</p>
              </div>
              <Button type="button" size="compact" disabled={pending} aria-label={`Revoke key #${key.id}`} onClick={() => {
                setError("");
                setRevokeId(key.id);
              }}>Revoke</Button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className={styles.notice}>{notice}</p>
      {revokeId === null && error && <p className="error-text" role="alert">{error}</p>}
      {revokeId !== null && (
        <Modal title={`Revoke key #${revokeId}?`} onClose={() => {
          if (!pending) {
            setRevokeId(null);
            setError("");
          }
        }}>
          <div className={styles.section}>
            <p>Requests using this key will stop working immediately.</p>
            {error && <p className="error-text" role="alert">{error}</p>}
            <div className={styles.actions}>
              <Button type="button" data-autofocus disabled={pending} onClick={() => {
                setRevokeId(null);
                setError("");
              }}>Cancel</Button>
              <Button type="button" variant="danger" disabled={pending} onClick={revokeKey}>
                {pending ? "Revoking…" : "Revoke key"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

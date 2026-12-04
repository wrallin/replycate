"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { Button, ButtonLink } from "./ui/button";
import { Textarea } from "./ui/field";

type Props = {
  projectId: number;
  livePrompt: string;
  draftPrompt: string | null;
};

export function ProjectPromptForm({ projectId, livePrompt, draftPrompt }: Props) {
  const router = useRouter();
  const saved = draftPrompt ?? livePrompt;
  const [prompt, setPrompt] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const nextPrompt = prompt.trim();
  const changed = nextPrompt !== saved;
  const savedStatus = draftPrompt === null ? "Deployed" : "Staged";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !changed) return;
    setSaving(true);
    setError("");
    setNotice("");

    const project = api.projects({ projectId });
    try {
      const result = await project["system-prompt"].put({ systemPrompt: nextPrompt });
      if (result.status === 409) {
        setError("Instructions changed. Reload this page and try again.");
        return;
      }
      if (result.error) throw result.error;
      setPrompt(nextPrompt);
      setNotice("Changes saved.");
      router.refresh();
    } catch {
      setError("Couldn’t save the instructions.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="project-section entity-form" onSubmit={save}>
      <div className="prompt-heading">
        <h2>Chatbot settings</h2>
        <span className="subtle">{changed ? "Unsaved" : savedStatus}</span>
      </div>
      <label>System instructions
        <Textarea rows={8} value={prompt} readOnly={saving}
          onChange={event => {
            setPrompt(event.target.value);
            setNotice("");
            setError("");
          }} />
      </label>
      <div className="prompt-actions">
        <Button type="submit" variant={changed ? "primary" : "secondary"} disabled={!changed || saving}>
          {saving ? "Saving…" : "Save to staging"}
        </Button>
        <ButtonLink href={`/projects/${projectId}/tests`} variant="ghost">Open autotests</ButtonLink>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" className="error-text">{error}</p>}
    </form>
  );
}

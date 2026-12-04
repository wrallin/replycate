"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { api } from "../../api/client";
import { maxUploadBytes } from "@allied-chatting/backend/upload-policy";
import { fileIssue, materialError } from "./material-utils";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { ProgressBar } from "./progress-bar";
import { Button } from "./ui/button";
import { Input, Textarea } from "./ui/field";

type ImportResult = { added: number; unchanged: number; failures: string[] };

export function MaterialUpload({ projectId, empty, children }: { projectId: number; empty: boolean; children: ReactNode }) {
  const router = useRouter();
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [total, setTotal] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pasting, setPasting] = useState(false);
  const importing = total > 0;

  useEffect(() => {
    if (empty) setResult(null);
  }, [empty]);

  function finish(outcome: ImportResult) {
    setResult(outcome);
    if (outcome.added || outcome.unchanged) router.refresh();
  }

  async function importFiles(files: File[], failures: string[] = []) {
    if (importing || (!files.length && !failures.length)) return;
    setResult(null);
    setCompleted(0);
    setTotal(files.length);
    const outcome = { added: 0, unchanged: 0, failures };
    await Promise.all(files.map(async (file) => {
      const path = file.webkitRelativePath || file.name;
      try {
        const issue = fileIssue(file);
        if (issue) {
          outcome.failures.push(`${path} — ${issue}`);
          return;
        }
        const body = file.webkitRelativePath ? { file, path } : { file };
        const { data, error } = await api.projects({ projectId }).sources.post(body);
        if (error || !data) {
          outcome.failures.push(`${path} — ${materialError(error, "Import failed.")}`);
        } else if (data.unchanged) {
          outcome.unchanged++;
        } else {
          outcome.added++;
        }
      } catch {
        outcome.failures.push(`${path} — Check your connection and try again.`);
      } finally {
        setCompleted(count => count + 1);
      }
    }));
    setTotal(0);
    finish(outcome);
  }

  function drop(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const files: File[] = [];
    let hasFolder = false;
    for (const item of Array.from(event.dataTransfer.items)) {
      if (item.kind !== "file") continue;
      if (item.webkitGetAsEntry?.()?.isDirectory) {
        hasFolder = true;
        continue;
      }

      const file = item.getAsFile();
      if (file) files.push(file);
    }

    if (!hasFolder) {
      void importFiles(Array.from(event.dataTransfer.files));
      return;
    }
    void importFiles(files, ["Use Upload folder to import a folder."]);
  }

  function uploadSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    void importFiles(files);
    event.currentTarget.value = "";
  }

  return (
    <>
      <section aria-labelledby="materials-heading" className={`doc-pane${dragging ? " is-dragging" : ""}`}
        onDragEnter={event => {
          if (importing || !event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          dragDepth.current++;
          setDragging(true);
        }}
        onDragLeave={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (!dragDepth.current) setDragging(false);
        }}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = importing ? "none" : "copy";
        }}
        onDrop={drop}
      >
        <header className="doc-heading">
          <h2 id="materials-heading">Materials</h2>
          <div className="doc-upload-buttons">
            <Button type="button" variant="primary" disabled={importing} onClick={() => filesInput.current?.click()}>
              <Icon name="upload" size={16} />Upload files
            </Button>
            <Button type="button" reflectedLight="left" disabled={importing} onClick={() => folderInput.current?.click()}>
              <Icon name="folder" size={16} />Upload folder
            </Button>
            <Button type="button" disabled={importing} onClick={() => setPasting(true)}>Paste text</Button>
          </div>
        </header>
        <Input variant="plain" ref={filesInput} type="file" multiple hidden onChange={uploadSelection} />
        <Input variant="plain" ref={folderInput} type="file" webkitdirectory="" hidden onChange={uploadSelection} />
        <ProgressBar className="doc-import-progress" label="Files processed" completed={completed} total={total} />
        {empty && !importing && !result?.added && !result?.unchanged && (
          <div className="doc-empty">
            <span className="doc-empty-icon"><Icon name="file" size={24} /></span>
            <h3>No materials yet</h3>
            <p>Drop text files up to 1 MB or PDF and DOCX files up to 10 MB.</p>
          </div>
        )}
        {result && (result.added > 0 || result.unchanged > 0) && (
          <div className="doc-notice doc-success" role="status">
            <span>
              {result.added > 0 && `${result.added} ${result.added === 1 ? "material" : "materials"} ready for testing. `}
              {result.unchanged > 0 && `${result.unchanged} already up to date.`}
            </span>
            <Link className="doc-link" href={`/projects/${projectId}/new`}>Open Debug</Link>
          </div>
        )}
        {!!result?.failures.length && (
          <div className="doc-notice doc-error" role="alert">
            {result.failures.length === 1 ? result.failures[0] : (
              <details><summary>{result.failures.length} items could not be imported</summary>
                <ul>{result.failures.slice(0, 30).map((error, index) => <li key={index}>{error}</li>)}</ul>
                {result.failures.length > 30 && <p>Showing the first 30 items.</p>}
              </details>
            )}
          </div>
        )}
        {children}
      </section>
      {pasting && <PasteMaterial projectId={projectId} onClose={() => setPasting(false)} onSave={unchanged => {
        setPasting(false);
        finish({ added: unchanged ? 0 : 1, unchanged: unchanged ? 1 : 0, failures: [] });
      }} />}
    </>
  );
}

function PasteMaterial({ projectId, onClose, onSave }: {
  projectId: number;
  onClose: () => void;
  onSave: (unchanged: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const tooLong = text.length > maxUploadBytes;
  const canSave = !saving && !tooLong && Boolean(title.trim() && text.trim());

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setErrorMessage("");
    try {
      const { error, data } = await api.projects({ projectId }).sources.post({ title: title.trim(), text });
      if (error || !data) setErrorMessage(materialError(error, "Couldn’t save this material. Try again."));
      else onSave(data.unchanged);
    } catch {
      setErrorMessage("Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Paste text" onClose={() => { if (!saving) onClose(); }}>
      <form className="doc-text-form" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>Material title<Input required maxLength={255} data-autofocus value={title} disabled={saving}
          onChange={event => setTitle(event.target.value)} placeholder="e.g. Returns policy" /></label>
        <label>Content<Textarea required rows={8} value={text} disabled={saving} aria-invalid={tooLong || undefined}
          aria-describedby={tooLong ? "note-size-error" : undefined}
          onChange={event => setText(event.target.value)} placeholder="Paste your product notes, FAQs, or help article…" /></label>
        {tooLong && <p className="doc-error-text" id="note-size-error" role="alert">Split longer notes into materials of up to {maxUploadBytes.toLocaleString("en-US")} characters each.</p>}
        {errorMessage && <p className="doc-error-text" role="alert">{errorMessage}</p>}
        <div className="doc-dialog-actions">
          <Button type="button" reflectedLight={canSave ? "right" : undefined} disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!canSave}>{saving ? "Adding material…" : "Add material"}</Button>
        </div>
      </form>
    </Modal>
  );
}

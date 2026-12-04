"use client";

import { useEffect, useRef, useState } from "react";
import { maxUploadBytes } from "@allied-chatting/backend/upload-policy";
import { api } from "../../api/client";
import type { Document, Version } from "../../api/types";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { fileIssue, formatMaterialDate, materialError } from "./material-utils";
import { Button } from "./ui/button";
import { Input, Select, Textarea } from "./ui/field";
import "./documents.css";

export function SourceDialog({ projectId, sourceId, version, versionTitle, sectionId, onClose, onChanged }: {
  projectId: number;
  sourceId: number;
  version?: number;
  versionTitle?: string;
  sectionId?: number;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [selected, setSelected] = useState(version);
  const [revision, setRevision] = useState(0);
  const [versions, setVersions] = useState<Version[]>([]);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [document, setDocument] = useState<Document | null>(null);
  const [readError, setReadError] = useState("");
  const [mode, setMode] = useState<"read" | "edit" | "archive">("read");
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [editError, setEditError] = useState("");
  const replaceInput = useRef<HTMLInputElement>(null);
  const tooLong = draft.length > maxUploadBytes;
  const canSave = !working && !tooLong && Boolean(draft.trim()) && draft !== document?.version.text;

  useEffect(() => {
    if (versionTitle) return;
    let active = true;
    setHistoryFailed(false);
    api.projects({ projectId }).sources({ sourceId }).versions.get().then(({ data, error }) => {
      if (!active) return;
      if (error) setHistoryFailed(true);
      else setVersions(data);
    }).catch(() => { if (active) setHistoryFailed(true); });
    return () => { active = false; };
  }, [projectId, sourceId, revision, versionTitle]);

  useEffect(() => {
    let active = true;
    setDocument(null);
    setReadError("");
    const source = api.projects({ projectId }).sources({ sourceId });
    const request = selected === undefined ? source.get() : source.versions({ number: selected }).get();
    request.then(({ data, error }) => {
      if (!active) return;
      if (error) setReadError("Couldn’t open this material.");
      else setDocument(data);
    }).catch(() => { if (active) setReadError("Couldn’t open this material."); });
    return () => { active = false; };
  }, [projectId, sourceId, selected, revision]);

  useEffect(() => {
    if (document && sectionId) window.document.getElementById(`section-${sectionId}`)?.scrollIntoView({ block: "nearest" });
  }, [document, sectionId]);

  function switchMode(next: typeof mode) {
    setFeedback("");
    setEditError("");
    setMode(next);
    if (next === "edit") setDraft(document?.version.text ?? "");
  }

  function selectVersion(number: number) {
    setSelected(number);
    setFeedback("");
    setEditError("");
  }

  function reloadMaterial() {
    setRevision(value => value + 1);
  }

  async function save(file?: File) {
    if (working || !document) return;
    if (!file && (!draft.trim() || tooLong)) return;
    if (file) {
      const issue = fileIssue(file);
      if (issue) {
        setEditError(issue);
        return;
      }
    }
    setEditError("");
    setFeedback("");
    setWorking(true);
    try {
      const source = api.projects({ projectId }).sources({ sourceId });
      const { error, data } = file
        ? await source.put({ file })
        : await source.put({ title: document.title, text: draft });
      if (error || !data) {
        setEditError(materialError(error, "Couldn’t save this version. Try again."));
        return;
      }
      setMode("read");
      setFeedback(data.unchanged ? "This version is already up to date." : "New version ready for testing.");
      if (!data.unchanged) {
        setSelected(data.version);
        reloadMaterial();
        onChanged?.();
      }
    } catch {
      setEditError("Check your connection and try again.");
    } finally {
      setWorking(false);
    }
  }

  async function archive() {
    if (working) return;
    setEditError("");
    setWorking(true);
    try {
      const { error } = await api.projects({ projectId }).sources.delete({ ids: [sourceId] });
      if (error) {
        setEditError(materialError(error, "Couldn’t archive this material. Try again."));
        return;
      }
      onChanged?.();
      onClose();
    } catch {
      setEditError("Check your connection and try again.");
    } finally {
      setWorking(false);
    }
  }

  const latest = versions[0]?.number;
  const canManage = Boolean(onChanged && document && !document.archivedAt && latest === document.version.number);

  return (
    <Modal title={versionTitle ?? document?.title ?? "Material"} className="doc-dialog" onClose={() => { if (!working) onClose(); }}>
      {readError && <p className="doc-error-text" role="alert">{readError} <Button type="button" variant="plain" className="doc-text-button" onClick={reloadMaterial}>Retry</Button></p>}
      {!document && !readError && <p className="doc-status" role="status">Loading material…</p>}

      {document && mode === "read" && <>
        <div className="doc-version-bar">
          <div className="doc-version-label">
            <Icon name="history" size={16} />
            {versions.length > 1 ? (
              <Select aria-label="Material version" value={document.version.number}
                onChange={event => selectVersion(Number(event.target.value))}>
                {versions.map(v => <option key={v.id} value={v.number}>Version {v.number} · {formatMaterialDate(v.createdAt)}</option>)}
              </Select>
            ) : <span>Version {document.version.number} · {formatMaterialDate(document.version.createdAt)}</span>}
          </div>
          {document.archivedAt && !versionTitle && <span>Archived</span>}
        </div>
        {historyFailed && <p className="doc-error-text" role="alert">Couldn’t load version history. <Button type="button" variant="plain" className="doc-text-button" onClick={reloadMaterial}>Retry</Button></p>}
        <div className="doc-reader" tabIndex={0} role="region" aria-label="Material content">
          {document.version.sections.map(({ id, section }) => (
            <article key={id} id={`section-${id}`} className={id === sectionId ? "is-cited" : undefined}>
              {id === sectionId && <small>Referenced passage</small>}
              {section.title && section.title !== document.title && <h3>{section.title}</h3>}
              <p>{section.context}</p>
            </article>
          ))}
        </div>
        {canManage && <div className="doc-dialog-actions">
          <Button type="button" variant="plain" className="doc-archive" disabled={working} onClick={() => switchMode("archive")}>
            <Icon name="archive" size={15} />Archive
          </Button>
          <Button type="button" disabled={working} onClick={() => replaceInput.current?.click()}>{working ? "Uploading…" : "Upload version"}</Button>
          {document.title.length <= 255 && <Button type="button" disabled={working} onClick={() => switchMode("edit")}>Edit text</Button>}
          <Input variant="plain" ref={replaceInput} type="file" hidden onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void save(file);
          }} />
        </div>}
      </>}

      {document && mode === "edit" && (
        <form className="doc-text-form" onSubmit={event => { event.preventDefault(); void save(); }}>
          <label>Material content<Textarea autoFocus value={draft} rows={10} disabled={working} aria-invalid={tooLong || undefined}
            aria-describedby={tooLong ? "version-help" : undefined} onChange={event => setDraft(event.target.value)} /></label>
          {tooLong && <p id="version-help" className="doc-error-text">Shorten this material to {maxUploadBytes.toLocaleString("en-US")} characters or fewer.</p>}
          <div className="doc-dialog-actions">
            <Button type="button" reflectedLight={canSave ? "right" : undefined} disabled={working} onClick={() => switchMode("read")}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={!canSave}>{working ? "Saving…" : "Save version"}</Button>
          </div>
        </form>
      )}

      {document && mode === "archive" && (
        <div className="doc-archive-confirm">
          <h3>Archive this material?</h3>
          <p>Debug will stop using this material now. Deploy to remove it from production.</p>
          <div className="doc-dialog-actions">
            <Button type="button" autoFocus disabled={working} onClick={() => switchMode("read")}>Cancel</Button>
            <Button type="button" variant="danger" disabled={working} onClick={() => void archive()}>{working ? "Archiving…" : "Archive material"}</Button>
          </div>
        </div>
      )}
      {feedback && <p className="doc-notice" role="status">{feedback}</p>}
      {editError && <p className="doc-error-text" role="alert">{editError}</p>}
    </Modal>
  );
}

"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { decodeUploadText, maxUploadBytes, uploadPathIssue } from "@allied-chatting/backend/upload-policy";
import { errorText } from "../lib/api";
import { droppedFiles, pickedFiles, type UploadItem } from "../lib/upload-files";
import { Icon } from "./icons";

type UploadBody = { file: File; path?: string };
type Replacement = { id: number; title: string };
type Result = { kind: "added" | "unchanged" | "skipped" | "failed"; path: string; message: string };
type Publish = (body: UploadBody, sourceId?: number) => Promise<{ unchanged: boolean; message: string }>;

function ImportReport({ rows, stopped }: { rows: Result[]; stopped: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const counts = { added: 0, unchanged: 0, skipped: 0, failed: 0 };
  for (const row of rows) counts[row.kind]++;
  const summary = [
    stopped && "Импорт остановлен",
    `Загружено ${counts.added}`,
    counts.unchanged > 0 && `Без изменений ${counts.unchanged}`,
    counts.skipped > 0 && `Пропущено ${counts.skipped}`,
    counts.failed > 0 && `Ошибок ${counts.failed}`,
  ].filter(Boolean).join(" · ");
  return <div className={`doc-notice${counts.failed ? " is-error" : ""}`}>
    <span role="status">{rows.length || stopped ? summary : "В выбранной папке нет файлов."}</span>
    {rows.length > 0 && <details onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Подробности</summary>
      {expanded && <ul className="doc-import-details">{rows.map((row, i) => <li key={i}>
        <strong>{row.path}</strong> — {row.message}
      </li>)}</ul>}
    </details>}
  </div>;
}

export function useDocumentUpload(publish: Publish, refresh: () => void) {
  const picker = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  const replacement = useRef<Replacement | undefined>(undefined);
  const task = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState("");
  const [report, setReport] = useState<{ rows: Result[]; stopped: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const busy = Boolean(progress);

  useEffect(() => () => {
    task.current?.abort();
    task.current = null;
  }, []);

  async function run(select: (signal: AbortSignal) => Promise<UploadItem[]> | UploadItem[], target?: Replacement) {
    if (task.current) return;
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    const rows: Result[] = [];
    setReport(null);
    setProgress("Читаем список файлов…");
    try {
      const items = await select(signal);
      for (const [i, item] of items.entries()) {
        if (signal.aborted) break;
        if (!("file" in item)) { rows.push(item); continue; }
        const { file } = item;
        const folder = target?.title.slice(0, target.title.lastIndexOf("/") + 1);
        const path = folder ? folder + file.name : item.path ?? (items.length > 1 ? file.name : undefined);
        const label = path || file.name;
        let issue = uploadPathIssue(label);
        if (!issue && file.size > maxUploadBytes) issue = "Файл больше 1 МиБ.";
        try {
          if (!issue) {
            const bytes = await file.arrayBuffer();
            try { decodeUploadText(bytes); } catch (error) { issue = errorText(error); }
          }
          if (issue) { rows.push({ kind: "skipped", path: label, message: issue }); continue; }
          if (signal.aborted) break;
          setProgress(`Индексируем ${i + 1} из ${items.length} · ${label}`);
          const result = await publish(path ? { file, path } : { file }, target?.id);
          rows.push({ kind: result.unchanged ? "unchanged" : "added", path: label, message: result.message });
        } catch (error) { rows.push({ kind: "failed", path: label, message: errorText(error) }); }
      }
    } catch (error) { rows.push({ kind: "failed", path: "Выбор файлов", message: errorText(error) }); }
    finally {
      if (task.current === controller) {
        task.current = null;
        setProgress("");
        setReport({ rows, stopped: signal.aborted });
        if (rows.some(row => row.kind === "added")) refresh();
      }
    }
  }

  function choose(target?: Replacement) {
    if (!picker.current || task.current) return;
    replacement.current = target;
    picker.current.multiple = !target;
    picker.current.click();
  }
  function chooseFolder() {
    if (!directory.current || task.current) return;
    directory.current.click();
  }
  const buttons = <div className="doc-upload-buttons">
    <button type="button" className="doc-button" disabled={busy} onClick={() => choose()}><Icon name="upload" size={16}/>Файлы</button>
    <button type="button" className="doc-button" disabled={busy} onClick={chooseFolder}><Icon name="folder" size={16}/>Папка</button>
  </div>;
  const controls = <>
    <input type="file" multiple hidden ref={picker} aria-label="Выбрать файлы" onChange={event => {
      const files = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";
      const target = replacement.current;
      if (files.length) void run(() => pickedFiles(target ? files.slice(0, 1) : files), target);
    }}/>
    <input type="file" multiple webkitdirectory="" hidden ref={directory} aria-label="Выбрать папку" onChange={event => {
      const files = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";
      void run(() => pickedFiles(files));
    }}/>
    {busy && <div className="doc-notice doc-upload-progress"><span role="status">{progress}</span>
      <button type="button" className="doc-link" disabled={task.current?.signal.aborted} onClick={() => {
        task.current?.abort();
        setProgress("Останавливаем импорт…");
      }}>Остановить</button>
    </div>}
    {report && <ImportReport {...report}/>}
  </>;
  const dropEvents = {
    onDragOver(event: DragEvent<HTMLElement>) {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = task.current ? "none" : "copy";
      setDragging(!task.current);
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop(event: DragEvent<HTMLElement>) {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      setDragging(false);
      const transfer = event.dataTransfer;
      void run(signal => droppedFiles(transfer, signal));
    },
  };
  return { choose, buttons, controls, busy, dragging, dropEvents };
}

export function EmptyDocuments({ project, busy, onChoose }: { project?: boolean; busy: boolean; onChoose: () => void }) {
  return <button type="button" className="doc-empty" disabled={busy} onClick={onChoose}>
    <span className="doc-empty-glyph"><Icon name="file" size={23}/></span>
    <strong>{project ? "Добавьте документы в проект" : "Добавьте документы в базу"}</strong>
    <span>Перетащите текстовые файлы или папку с кодом. До 1 МиБ на файл.</span>
  </button>;
}

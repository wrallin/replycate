"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, errorText, unwrap } from "../lib/api";
import { Icon } from "./icons";
import { EmptyDocuments, useDocumentUpload } from "./document-upload";
import { Modal } from "./modal";
import "./documents.css";

function useResource<T>(read: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    let active = true;
    setResult({});
    queueMicrotask(async () => {
      if (!active) return;
      try {
        const data = await read();
        if (active) setResult({ data });
      } catch (e) {
        if (active) setResult({ error: errorText(e) });
      }
    });
    return () => { active = false; };
  }, [read, attempt]);
  return { ...result, reload: () => setAttempt(n => n + 1) };
}

function LoadState({ error, onRetry }: { error?: string; onRetry: () => void }) {
  return error ? <div className="doc-status" role="alert">{error}
    <button type="button" onClick={onRetry} className="doc-link">Повторить</button>
  </div> : <p className="doc-status" role="status">Загрузка…</p>;
}

function formattedDate(date: string | Date) {
  return new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
}

export function ProjectDocuments({ projectId }: { projectId: number }) {
  const sources = useResource(useCallback(async () => unwrap(await api().projects({ projectId }).sources.get()), [projectId]));
  const [viewing, setViewing] = useState<{ sourceId: number; version?: number; sectionId?: number } | null>(null);
  const search = useCallback(async (query: string) => {
    const hits = unwrap(await api().projects({ projectId }).search.get({ query: { query } }));
    return hits.map(({ context, id, sourceId, version, page, title }) => ({
      text: context,
      label: title && page && (title === page || title.startsWith(page + " · ")) ? title : [page, title].filter(Boolean).join(" · "),
      open: sourceId && version ? () => setViewing({ sourceId, version, sectionId: id }) : undefined,
    }));
  }, [projectId]);
  const [archiving, setArchiving] = useState<{ id: number; title: string } | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const upload = useDocumentUpload(async (body, sourceId) => {
    const collection = api().projects({ projectId }).sources;
    const response = sourceId === undefined
      ? unwrap(await collection.post(body))
      : unwrap(await collection({ sourceId }).put(body));
    return { unchanged: response.unchanged, message: response.unchanged
      ? "Эта версия уже загружена." : `Готов к поиску. Версия ${response.version}.` };
  }, sources.reload);

  async function archive() {
    if (!archiving || archiveBusy) return;
    setArchiveBusy(true);
    setArchiveError("");
    try {
      unwrap(await api().projects({ projectId }).sources({ sourceId: archiving.id }).delete());
      setArchiving(null);
      sources.reload();
    } catch (error) { setArchiveError(errorText(error)); }
    finally { setArchiveBusy(false); }
  }

  return <section className={`doc-pane project-documents${upload.dragging ? " is-dragging" : ""}`} aria-label="Документы проекта" {...upload.dropEvents}>
    <header className="doc-heading"><div><h2>Документы</h2><p>Источники для ответов в чатах проекта.</p></div>
      {upload.buttons}
    </header>
    {upload.controls}
    {!sources.data ? <LoadState error={sources.error} onRetry={sources.reload} />
      : !sources.data.length ? <EmptyDocuments project busy={upload.busy} onChoose={() => upload.choose()} />
      : <SemanticSearch label="Поиск по смыслу в документах проекта" search={search}>
        <ul className="doc-list">{sources.data.map(source => {
        const version = source.versions[0];
        return <li key={source.id} className="doc-row">
          <button type="button" className="doc-read" onClick={() => setViewing({ sourceId: source.id })}>
            <span className="doc-file"><Icon name="file" size={18}/></span>
            <span className="doc-row-copy"><strong>{source.title}</strong>{version && <small>Версия {version.number} · {formattedDate(version.createdAt)}</small>}</span>
          </button>
          <button type="button" className="doc-icon-button" disabled={upload.busy} aria-label={`Загрузить новую версию «${source.title}»`} title="Загрузить новую версию" onClick={() => upload.choose(source)}><Icon name="upload" size={16}/></button>
          <button type="button" className="doc-icon-button" disabled={upload.busy} aria-label={`Архивировать «${source.title}»`} title="Архивировать" onClick={() => { setArchiveError(""); setArchiving(source); }}><Icon name="archive" size={16}/></button>
        </li>;
      })}</ul></SemanticSearch>}
    {viewing && <SourceDialog projectId={projectId} {...viewing} highlightLabel="Найденный фрагмент" onClose={() => setViewing(null)}/>}
    {archiving && <Modal title="Архивировать документ?" onClose={() => { if (!archiveBusy) setArchiving(null); }}>
      <p className="doc-confirm-text">«{archiving.title}» исчезнет из поиска проекта. Цитаты в прежних ответах останутся доступны.</p>
      {archiveError && <p role="alert" className="doc-notice is-error">{archiveError}</p>}
      <div className="doc-dialog-actions">
        <button type="button" className="doc-button" disabled={archiveBusy} onClick={() => setArchiving(null)}>Отмена</button>
        <button type="button" className="doc-button doc-danger" disabled={archiveBusy} onClick={() => void archive()}>{archiveBusy ? "Архивируем…" : "Архивировать"}</button>
      </div>
    </Modal>}
  </section>;
}

export function SourceDialog({ projectId, sourceId, version, sectionId, highlightLabel = "Цитата из ответа", onClose }: {
  projectId: number; sourceId: number; version?: number; sectionId?: number; highlightLabel?: string; onClose: () => void;
}) {
  const [selected, setSelected] = useState(version);
  const versions = useResource(useCallback(async () =>
    unwrap(await api().projects({ projectId }).sources({ sourceId }).versions.get()), [projectId, sourceId]));
  const document = useResource(useCallback(async () => {
    const source = api().projects({ projectId }).sources({ sourceId });
    return selected === undefined ? unwrap(await source.get()) : unwrap(await source.versions({ number: selected }).get());
  }, [projectId, sourceId, selected]));
  const current = document.data;
  return <Modal title={current?.title ?? "Документ"} onClose={onClose}>
    {versions.error && <LoadState error={versions.error} onRetry={versions.reload}/>}
    {versions.data?.length ? <div className="doc-version-bar">
      <label><Icon name="history" size={15}/>
        <select aria-label="Версия документа" value={selected ?? versions.data[0].number} onChange={event => setSelected(Number(event.target.value))}>
          {versions.data.map(v => <option key={v.id} value={v.number}>Версия {v.number} · {formattedDate(v.createdAt)}</option>)}
        </select>
      </label>
      {current?.archivedAt && <span>В архиве</span>}
    </div> : null}
    {!current ? <LoadState error={document.error} onRetry={document.reload}/> :
      <SectionReader page={current.version.sections[0]?.section?.page ?? current.title} sections={current.version.sections.map(({id, section}) => ({
        id, title: section?.title ?? null, context: section?.context ?? null,
      }))} highlightId={sectionId} highlightLabel={highlightLabel}/>}
  </Modal>;
}

type PageSection = { id: number; title: string | null; context: string | null };
type KnowledgePage = { name: string; sections: PageSection[] };

const codeExtensions = new Set(
  "js jsx mjs cjs ts tsx cts mts py pyi rb rs go java kt kts cs c h cc hh cpp hpp cxx hxx swift scala m mm sh bash zsh ps1 bat php lua pl r dart sql prisma proto gql graphql html htm svg css scss sass less vue svelte astro json jsonc yaml yml toml xml ini conf cfg properties".split(" "),
);

function isCodePage(page: string) {
  const filename = page.split("/").at(-1) ?? "";
  const extension = filename.split(".").at(-1)?.toLowerCase();
  return Boolean(extension && filename.includes(".") && codeExtensions.has(extension))
    || /^(?:Dockerfile(?:\..+)?|Makefile|Gemfile|Jenkinsfile|CMakeLists\.txt|\.gitignore|\.dockerignore)$/i.test(filename);
}

function SectionReader({ page, sections, highlightId, highlightLabel, onEdit }: {
  page: string; sections: PageSection[]; highlightId?: number; highlightLabel: string; onEdit?: (section: PageSection) => void;
}) {
  const highlighted = useRef<HTMLElement>(null);
  useEffect(() => { highlighted.current?.scrollIntoView({ block: "nearest" }); }, [highlightId, sections]);
  return <div className="doc-reader">{sections.map(section => {
    const highlight = section.id === highlightId;
    return <article key={section.id} ref={highlight ? highlighted : undefined} className={highlight ? "is-cited" : undefined}>
      {highlight && <small>{highlightLabel}</small>}
      <div className="doc-section-heading">
        {section.title && <h3>{section.title}</h3>}
        {onEdit && <button type="button" className="doc-icon-button" aria-label={`Изменить раздел «${section.title ?? "Без названия"}»`}
          title="Изменить раздел" onClick={() => onEdit(section)}><Icon name="pencil" size={15}/></button>}
      </div>
      {isCodePage(page) ? <pre className="doc-code"><code>{section.context}</code></pre> : <p>{section.context}</p>}
    </article>;
  })}</div>;
}

async function readKnowledge() {
  const rows = unwrap(await api().data.sections.get());
  const pages = new Map<string, KnowledgePage>();
  for (const { id, page, title, context } of rows.sort((a, b) => a.id - b.id)) {
    const name = page ?? "Без названия";
    const group: KnowledgePage = pages.get(name) ?? { name, sections: [] };
    group.sections.push({ id, title, context });
    pages.set(name, group);
  }
  return [...pages.values()].sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

function sectionCount(n: number) {
  const form = new Intl.PluralRules("ru").select(n);
  return `${n} ${form === "one" ? "раздел" : form === "few" ? "раздела" : "разделов"}`;
}

type Fragment = { text: string; label?: string; open?: () => void };
type SearchFn = (query: string) => Promise<Fragment[]>;

function SemanticSearch({ label, search, answer, children }: {
  label: string; search: SearchFn; answer?: (question: string) => Promise<string>; children: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  function clear() { setDraft(""); setQuery(""); input.current?.focus(); }
  return <>
    <form className="doc-search" role="search" aria-label={label} onSubmit={event => {
      event.preventDefault();
      setQuery(draft.trim());
    }}>
      <Icon name="search" size={18}/>
      <input ref={input} type="text" aria-label={label} placeholder="Найти фрагмент по смыслу…" value={draft} onChange={event => {
        setDraft(event.target.value);
        if (!event.target.value.trim()) setQuery("");
      }}/>
      {draft && <button type="button" className="doc-icon-button" aria-label="Очистить поиск" onClick={clear}><Icon name="x" size={15}/></button>}
      <button type="submit" className="doc-search-submit" disabled={!draft.trim()}>Найти</button>
    </form>
    {query ? <SearchResults key={query} query={query} search={search} answer={answer}/> : children}
  </>;
}

function SearchResults({ query, search, answer }: { query: string; search: SearchFn; answer?: (question: string) => Promise<string> }) {
  const hits = useResource(useCallback(() => search(query), [query, search]));
  const [requested, setRequested] = useState(false);
  return <section className="doc-search-results" aria-live="polite">
    <h2>Фрагменты по запросу «{query}»</h2>
    {!hits.data ? <LoadState error={hits.error} onRetry={hits.reload}/> : !hits.data.length ?
      <p className="doc-status">Похожих фрагментов нет. Попробуйте другую формулировку.</p> : <>
        {answer && <div className="doc-answer">{requested ? <KnowledgeAnswer query={query} answer={answer}/> :
          <button type="button" className="doc-button" onClick={() => setRequested(true)}>Получить ответ по базе</button>}</div>}
        {hits.data.map((hit, i) => <article className="doc-hit" key={i}>
          {hit.open && <button type="button" className="doc-link" onClick={hit.open}><Icon name="file" size={14}/>{hit.label || "Открыть документ"}</button>}
          <p>{hit.text}</p>
        </article>)}
      </>}
  </section>;
}

function KnowledgeAnswer({ query, answer }: { query: string; answer: (question: string) => Promise<string> }) {
  const reply = useResource(useCallback(() => answer(query), [query, answer]));
  if (reply.error) return <LoadState error={reply.error} onRetry={reply.reload}/>;
  return reply.data ? <><h3>Ответ по базе</h3><p>{reply.data}</p></> : <p role="status">Готовим ответ…</p>;
}

async function answerFromKnowledge(question: string) {
  return unwrap(await api().data.answer.get({ query: { question } })).answer;
}

function SectionEditor({ page, section, onClose, onSave }: {
  page: string; section: PageSection; onClose: () => void; onSave: (updated: PageSection | null) => void;
}) {
  const [title, setTitle] = useState(section.title ?? "");
  const [context, setContext] = useState(section.context ?? "");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const endpoint = api().data({ id: section.id });
      if (deleting) {
        unwrap(await endpoint.delete());
        onSave(null);
      } else {
        const updated = { id: section.id, title: title.trim(), context };
        unwrap(await endpoint.put({ page, title: updated.title, context: updated.context, page_vector: [], title_vector: [], context_vector: [] }));
        onSave(updated);
      }
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }
  const changed = title.trim() !== (section.title ?? "") || context !== (section.context ?? "");
  return <Modal title={deleting ? "Удалить раздел?" : "Изменить раздел"} onClose={() => { if (!busy) onClose(); }}>
    <form className="entity-form doc-editor" onSubmit={event => { event.preventDefault(); void submit(); }}>
      {deleting ? <p>Раздел «{section.title || page}» будет удалён из базы знаний.</p> : <>
        <label>Заголовок<input required data-autofocus value={title} onChange={event => setTitle(event.target.value)}/></label>
        <label>Текст<textarea required value={context} rows={7} onChange={event => setContext(event.target.value)}/></label>
      </>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="dialog-actions">
        {!deleting && <button type="button" className="link-danger" disabled={busy} onClick={() => { setDeleting(true); setError(""); }}><Icon name="trash" size={15}/>Удалить</button>}
        <button type="button" className="secondary-button" disabled={busy} onClick={() => deleting ? setDeleting(false) : onClose()}>Отмена</button>
        <button type="submit" className={deleting ? "danger-button" : "primary-button"} disabled={busy || (!deleting && (!changed || !title.trim() || !context.trim()))}>
          {busy ? "Сохраняем…" : deleting ? "Удалить раздел" : "Сохранить"}
        </button>
      </div>
    </form>
  </Modal>;
}

export function KnowledgeView() {
  const pages = useResource(readKnowledge);
  const [openPage, setOpenPage] = useState<(KnowledgePage & { sectionId?: number }) | null>(null);
  const [editing, setEditing] = useState<PageSection | null>(null);
  const search = useCallback(async (query: string) => {
    const hits = unwrap(await api().data.search.get({ query: { query } }));
    return hits.map(text => {
      const matches = pages.data?.filter(page => page.sections.some(section => section.context === text));
      const page = matches?.length === 1 ? matches[0] : undefined;
      return {
        text, label: page?.name,
        open: page ? () => setOpenPage({ ...page, sectionId: page.sections.find(section => section.context === text)?.id }) : undefined,
      };
    });
  }, [pages.data]);
  const upload = useDocumentUpload(async body => {
    const result = unwrap(await api().data.import.post(body));
    return { unchanged: result.skipped, message: result.skipped ? "Уже есть в базе." : "Добавлен в базу." };
  }, pages.reload);
  return <section className={`doc-pane knowledge-view${upload.dragging ? " is-dragging" : ""}`} {...upload.dropEvents}>
    <header className="doc-heading"><div><h1>База знаний</h1><p>Поиск и ответы по общим документам.</p></div>
      {upload.buttons}
    </header>
    {upload.controls}
    {!pages.data ? <LoadState error={pages.error} onRetry={pages.reload}/> : pages.data.length ?
      <SemanticSearch label="Поиск по смыслу в базе знаний" search={search} answer={answerFromKnowledge}>
        <ul className="doc-list">{pages.data.map(page =>
          <li className="doc-row" key={page.name}><button className="doc-read" type="button" onClick={() => setOpenPage(page)}>
            <span className="doc-file"><Icon name="file" size={18}/></span>
            <span className="doc-row-copy"><strong>{page.name}</strong><small>{sectionCount(page.sections.length)}</small></span>
            <Icon name="arrow-right" size={16} className="doc-row-arrow"/>
          </button></li>)}</ul>
      </SemanticSearch> : <EmptyDocuments busy={upload.busy} onChoose={() => upload.choose()}/>}
    {openPage && (editing ? <SectionEditor page={openPage.name} section={editing} onClose={() => setEditing(null)} onSave={updated => {
      const sections = updated
        ? openPage.sections.map(section => section.id === updated.id ? updated : section)
        : openPage.sections.filter(section => section.id !== editing.id);
      setEditing(null);
      setOpenPage(sections.length ? { ...openPage, sections } : null);
      pages.reload();
    }}/> : <Modal title={openPage.name} onClose={() => setOpenPage(null)}>
      <SectionReader page={openPage.name} sections={openPage.sections} onEdit={setEditing} highlightId={openPage.sectionId} highlightLabel="Найденный фрагмент"/>
    </Modal>)}
  </section>;
}

"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, errorText, unwrap, type Chat, type Project } from "../lib/api";
import { BrandMark, Icon } from "./icons";
import "./chat.css";

type Message = { id: number; role: "USER" | "ASSISTANT"; content: string; createdAt: string | Date; citations?: unknown };
type Citation = { sourceId: number; version: number; sectionId: number; page: string | null; title: string | null };
type Pair = { user: Message; assistant: Message };
type Delivery = { content: string; result: Promise<Pair> };
type ChatProps = {
  chatId: number | null;
  project: Project | null;
  onCreated: (chat: Chat) => void;
  onOpenSource: (projectId: number, sourceId: number, version: number, sectionId?: number) => void;
  onManageChat: (chat: Chat) => void;
};

const deliveries = new Map<number, Delivery>();
const creating = new Map<string, Promise<Chat>>();

function draftKey(chatId: number | null, projectId?: number) {
  return "allied:draft:" + (chatId === null ? "new:" + (projectId ?? "general") : chatId);
}

function readDraft(key: string) {
  try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; }
}

function saveDraft(key: string, value: string) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch { /* The composer still works when browser storage is unavailable. */ }
}

function createChat(project: Project | null, content: string) {
  const key = JSON.stringify([project?.id, content]);
  const pending = creating.get(key);
  if (pending) return pending;
  const title = content.replace(/\s+/g, " ").slice(0, 70);
  const endpoint = project ? api().projects({ projectId: project.id }).chats : api().chats;
  const result = endpoint.post({ title }).then(unwrap).finally(() => creating.delete(key));
  creating.set(key, result);
  return result;
}

function sendToChat(chatId: number, content: string): Delivery {
  const pending = deliveries.get(chatId);
  if (pending) return pending;
  const result = api().chats({ chatId }).messages.post({ content }).then(unwrap);
  const delivery = { content, result };
  deliveries.set(chatId, delivery);
  saveDraft(draftKey(chatId), content);
  result.then(
    () => { deliveries.delete(chatId); saveDraft(draftKey(chatId), ""); },
    () => { deliveries.delete(chatId); },
  );
  return delivery;
}

function mergeMessages(previous: Message[], incoming: Message[]) {
  const byId = new Map(previous.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

function sourceCitations(value: unknown): Citation[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Citation => item && Number.isInteger(item.sourceId)
    && Number.isInteger(item.version) && Number.isInteger(item.sectionId));
}

function inline(text: string, citations: Citation[], open: (item: Citation) => void) {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\[\d+\])/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    const number = /^\[(\d+)\]$/.exec(part);
    const source = number && citations[Number(number[1]) - 1];
    if (source) return <button className="chat-ref" key={index} onClick={() => open(source)}
      aria-label={`Открыть источник ${number[1]}: ${source.title || source.page || "документ"}`}>{part}</button>;
    return part;
  });
}

function answerContent(text: string, citations: Citation[], open: (item: Citation) => void) {
  return text.split(/^```[^\n]*\n?/gm).map((segment, segmentIndex) => {
    if (segmentIndex % 2) return <pre key={segmentIndex}><code>{segment.replace(/\n$/, "")}</code></pre>;
    return segment.split(/\n\s*\n/).filter(Boolean).map((block, blockIndex) => {
      const key = segmentIndex + "-" + blockIndex;
      const lines = block.trim().split("\n");
      if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
        return <ul key={key}>{lines.map((line, i) => <li key={i}>{inline(line.replace(/^\s*[-*]\s+/, ""), citations, open)}</li>)}</ul>;
      }
      if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
        return <ol key={key}>{lines.map((line, i) => <li key={i}>{inline(line.replace(/^\s*\d+[.)]\s+/, ""), citations, open)}</li>)}</ol>;
      }
      return <div key={key} className="chat-paragraph">{lines.map((line, i) => /^#{1,6}\s+/.test(line)
        ? <h3 key={i}>{inline(line.replace(/^#{1,6}\s+/, ""), citations, open)}</h3>
        : <span key={i}>{i > 0 && <br />}{inline(line, citations, open)}</span>)}</div>;
    });
  });
}

function timestamp(value: string | Date) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function MessageRow({ message, open }: { message: Message; open: (item: Citation) => void }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const assistant = message.role === "ASSISTANT";
  const citations = sourceCitations(message.citations);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setCopyError(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch { setCopyError(true); }
  }
  return <article className={assistant ? "chat-message assistant" : "chat-message user"} aria-label={assistant ? "Ответ Allied" : "Ваше сообщение"}>
    <div className="chat-byline">{assistant && <span className="chat-avatar" aria-hidden="true"><BrandMark /></span>}
      <strong>{assistant ? "Allied" : "Вы"}</strong><time>{timestamp(message.createdAt)}</time>
    </div>
    <div className="chat-prose">{assistant ? answerContent(message.content, citations, open) : message.content}</div>
    {assistant && citations.length > 0 && <div className="chat-sources" aria-label="Источники ответа">
      {citations.map((source, i) => <button key={source.sectionId} onClick={() => open(source)}
        title={`${source.page || "Документ"} · версия ${source.version}`}>
        <span className="chat-source-number">{i + 1}</span>
        <span>{source.title || source.page || "Документ"}</span>
      </button>)}
    </div>}
    {assistant && <div className="chat-message-actions"><button onClick={copy} type="button"
      title={copied ? "Скопировано" : "Скопировать ответ"} aria-label={copied ? "Скопировано" : "Скопировать ответ"}>
      <Icon name={copied ? "check" : "copy"} size={15} /></button>
      <span role="status">{copied ? "Скопировано" : copyError ? "Выделите текст и скопируйте вручную." : ""}</span></div>}
  </article>;
}

type ComposerProps = {
  value: string; onChange: (value: string) => void; onSend: () => void;
  busy?: boolean; disabled?: boolean; focusOnOpen?: boolean; placeholder?: string; children?: ReactNode;
};

export function ChatComposer({ value, onChange, onSend, busy, disabled, focusOnOpen, placeholder = "Напишите сообщение…", children }: ComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const allowed = !!value.trim() && !busy && !disabled;
  useEffect(() => {
    if (focusOnOpen && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      field.current?.focus({ preventScroll: true });
    }
  }, [focusOnOpen]);
  useEffect(() => {
    if (!field.current) return;
    const el = field.current;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 168) + "px";
  }, [value]);
  return <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); if (allowed) onSend(); }}>
    <textarea ref={field} rows={1} value={value} aria-label={placeholder} placeholder={placeholder}
      disabled={disabled} readOnly={busy} onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
          event.preventDefault();
          if (allowed) onSend();
        }
      }} />
    <div className="chat-composer-bar">{children}
      <button type="submit" className="chat-send" disabled={!allowed} aria-label="Отправить сообщение" title="Отправить · Enter">
        <Icon name="arrow-up" size={18}/></button>
    </div>
  </form>;
}

export function ChatView(props: ChatProps) {
  const key = draftKey(props.chatId, props.project?.id);
  return <ChatSession key={key} {...props} />;
}

function ChatSession({ chatId, project, onCreated, onOpenSource, onManageChat }: ChatProps) {
  const key = draftKey(chatId, project?.id);
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [load, setLoad] = useState(chatId !== null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const live = useRef(false);
  const sending = useRef(false);
  const savedChat = useRef(chatId);
  const scroll = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const callbacks = useRef({ onCreated });
  useEffect(() => { callbacks.current = { onCreated }; }, [onCreated]);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { setDraft(readDraft(key)); }, [key]);

  const observe = useCallback(async (operation: Delivery) => {
    sending.current = true;
    setError("");
    setPending(operation.content);
    setDraft("");
    try {
      const result = await operation.result;
      if (live.current) setMessages((previous) => mergeMessages(previous, [result.user, result.assistant]));
    } catch (e) {
      if (live.current) {
        setDraft(operation.content);
        setError(errorText(e));
        setRefresh((n) => n + 1);
      }
    } finally {
      if (live.current) { setPending(""); sending.current = false; }
    }
  }, []);

  const send = useCallback(async (raw: string) => {
    const content = raw.trim();
    if (!content || sending.current) return;
    sending.current = true;
    nearBottom.current = true;
    setError("");
    setPending(content);
    setDraft("");
    saveDraft(key, content);
    try {
      let id = savedChat.current;
      let created: Chat | null = null;
      if (id === null) {
        created = await createChat(project, content);
        id = created.id;
        savedChat.current = id;
        if (live.current) setChat(created);
        if (readDraft(key) === content) saveDraft(key, "");
      }
      const operation = sendToChat(id, content);
      if (live.current) {
        void observe(operation);
        if (created) callbacks.current.onCreated(created);
      }
    } catch (e) {
      if (live.current) {
        setError(errorText(e));
        setPending("");
        setDraft(content);
        sending.current = false;
      }
    }
  }, [key, project, observe]);

  useEffect(() => {
    if (chatId === null) return;
    let active = true;
    const endpoint = api().chats({ chatId });
    setLoad(true);
    setLoadError("");
    Promise.all([endpoint.get().then(unwrap), endpoint.messages.get().then(unwrap)])
      .then(([item, history]) => {
        if (active) { setChat(item); setMessages((old) => mergeMessages(old, history)); }
      })
      .catch((e: unknown) => { if (active) setLoadError(errorText(e)); })
      .finally(() => { if (active) setLoad(false); });
    const task = deliveries.get(chatId);
    if (task) void observe(task);
    return () => { active = false; };
  }, [chatId, refresh, observe]);

  useEffect(() => {
    if (nearBottom.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, pending, load]);

  const open = (citation: Citation) => {
    const id = chat?.projectId ?? project?.id;
    if (id !== null && id !== undefined) onOpenSource(id, citation.sourceId, citation.version, citation.sectionId);
  };
  return <section className="chat-view">
    <header className="chat-head">
      <div><div className="chat-scope"><Icon name={project ? "folder" : "chat"} size={15}/>{project?.name || "Общий чат"}</div>
        <h1>{chat?.title || (chatId === null ? "Новый чат" : "Диалог")}</h1>
      </div>
      {chat && <button type="button" className="chat-more" aria-label="Действия с чатом" title="Действия с чатом"
        onClick={() => onManageChat(chat)}><Icon name="more" size={20}/></button>}
    </header>
    <div className="chat-scroll" ref={scroll} onScroll={(e) => {
      const el = e.currentTarget;
      nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 110;
    }}>
      <div className="chat-thread" role="log" aria-label="Сообщения чата">
        {load && !pending && !messages.length && <p className="chat-quiet" role="status">Загружаем сообщения…</p>}
        {loadError && <div className="chat-warning" role="alert">{loadError} <button onClick={() => setRefresh((n) => n + 1)}>Повторить</button></div>}
        {!load && !loadError && !messages.length && !pending && <div className="chat-empty">
          <div className="chat-empty-symbol"><Icon name={project ? "folder" : "chat"} size={25}/></div>
          <h2>{project ? "Вопрос по документам" : "О чём поговорим?"}</h2>
          <p>{project ? "Ответы опираются на документы проекта. По цитате можно открыть исходный фрагмент." : "Отправьте первое сообщение. Диалог сохранится в истории."}</p>
        </div>}
        {messages.map((message) => <MessageRow key={message.id} message={message} open={open}/>)}
        {pending && <><article className="chat-message user"><div className="chat-byline"><strong>Вы</strong></div>
          <div className="chat-prose">{pending}</div></article>
          <div className="chat-thinking" role="status"><span className="chat-pulse" aria-hidden="true"/>Allied готовит ответ…</div></>}
      </div>
    </div>
    <footer className="chat-bottom">
      {error && <p className="chat-warning" role="alert">{error} Сообщение сохранено в поле ввода.</p>}
      <ChatComposer value={draft} busy={!!pending} disabled={load || !!loadError} focusOnOpen={chatId === null}
        onChange={(value) => { setDraft(value); saveDraft(draftKey(savedChat.current, project?.id), value); }}
        onSend={() => void send(draft)}>
        {project && <span className="chat-composer-info"><Icon name="file" size={14}/>По документам проекта</span>}
      </ChatComposer>
      <div className="chat-key-hint">Enter — отправить <span>·</span> Shift + Enter — новая строка</div>
    </footer>
  </section>;
}

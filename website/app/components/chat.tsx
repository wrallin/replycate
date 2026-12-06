"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createChat, deleteChat, readChatMessages, renameChat, sendChatMessage } from "../../api/chats/client";
import type { getWorkspaceProject } from "../../api/projects/server";
import { ChatList, type TestChats } from "./chat-list";
import { ChatMessage, type ChatMessages, type Citation } from "./chat-message";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { NameDialog } from "./name-dialog";
import { SourceDialog } from "./source-dialog";
import { Button, ButtonLink } from "./ui/button";
import { Textarea } from "./ui/field";
import "./chat.css";

export function ChatView({ chat, chats, project, sourceCount, initialMessages }: {
  chat?: TestChats[number];
  chats: TestChats;
  project: Awaited<ReturnType<typeof getWorkspaceProject>>;
  sourceCount: number;
  initialMessages: ChatMessages;
}) {
  const router = useRouter();
  const projectPath = `/projects/${project.id}`;
  const [created, setCreated] = useState<TestChats[number]>();
  const conversation = chat ?? created;
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<"settings" | "history" | null>(null);
  const [citation, setCitation] = useState<Citation | null>(null);
  const [navigating, startTransition] = useTransition();
  const thread = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const sending = useRef(false);
  const hasMaterials = sourceCount > 0;
  const busy = Boolean(pending) || navigating;
  const createdChatInHistory = created && chats.some(chat => chat.id === created.id);
  const history = created && !createdChatInHistory ? [created, ...chats] : chats;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [messages, pending]);

  async function send() {
    const content = text.trim();
    if (!content || sending.current || busy || !hasMaterials) return;
    sending.current = true;
    setPending(content);
    setText("");
    setError("");

    function restoreInput(message: string) {
      if (!mounted.current) return;
      setText(content);
      setError(message);
    }

    try {
      let active = conversation;
      if (!active) {
        const title = Array.from(content).slice(0, 70).join("");
        const result = await createChat(project.id, title);
        if (result.error) {
          restoreInput("We couldn’t start a conversation. Try sending your question again.");
          return;
        }
        active = result.data;
        setCreated(active);
      }

      const reply = await sendChatMessage(project.id, active.id, content);
      if (reply.status === 409) {
        const latest = await readChatMessages(project.id, active.id);
        if (latest.data) {
          setMessages(latest.data);
          restoreInput("New messages arrived in this chat. Review them and send your question again.");
        } else {
          restoreInput("This conversation changed. Reopen it from history to see the latest messages.");
        }
        return;
      }
      if (reply.error) {
        if (!reply.response) {
          restoreInput("The connection was interrupted. Check your conversation history before sending again.");
        } else if (reply.status === 503) {
          restoreInput("The AI service is unavailable. Try sending your question again in a moment.");
        } else {
          restoreInput("Your chatbot couldn’t answer this time. Try sending your question again.");
        }
        return;
      }

      if (!mounted.current) return;
      const { user, assistant } = reply.data;
      setMessages(old => [...old, user, assistant]);
      if (!chat) {
        const path = `${projectPath}/chats/${active.id}`;
        startTransition(() => {
          router.replace(path, { scroll: false });
          router.refresh();
        });
      }
    } catch {
      restoreInput("The connection was interrupted. Check your connection and send your question again.");
    } finally {
      sending.current = false;
      if (mounted.current) setPending("");
    }
  }

  async function rename(title: string) {
    if (!conversation) return;
    const result = await renameChat(project.id, conversation.id, title);
    if (result.error) throw new Error("We couldn’t rename this conversation. Try again.");
    if (!chat) setCreated(result.data);
    setPanel(null);
    router.refresh();
  }

  async function remove() {
    if (!conversation) return;
    const result = await deleteChat(project.id, conversation.id);
    if (result.error) throw new Error("We couldn’t delete this conversation. Try again.");
    setPanel(null);
    setCreated(undefined);
    router.replace(`${projectPath}/new`);
    router.refresh();
  }

  return (
    <section className="chat-view" aria-labelledby="conversation-title">
      <header className="chat-head">
        <div className="chat-heading">
          <h2 id="conversation-title">{conversation?.title ?? "New conversation"}</h2>
          <Link className="chat-scope" href={projectPath}>
            <Icon name="file" size={14} />
            {sourceCount} {sourceCount === 1 ? "material" : "materials"} connected
          </Link>
        </div>
        <div className="chat-tools">
          {chat && <ButtonLink href={`${projectPath}/new`} aria-label="New conversation" title="New conversation">
            <Icon name="plus" size={16} /><span>New chat</span>
          </ButtonLink>}
          <Button type="button" aria-label="Conversation history" title="Conversation history" onClick={() => setPanel("history")}>
            <Icon name="history" size={16} /><span>History</span>
          </Button>
          {conversation && <Button type="button" variant="ghost" size="icon" aria-label="Conversation settings" title="Conversation settings"
            disabled={busy} onClick={() => setPanel("settings")}><Icon name="more" size={18} /></Button>}
        </div>
      </header>

      <div className="chat-scroll" ref={thread}>
        {messages.length > 0 || pending ? (
          <div className="chat-thread" role="log" aria-label="Conversation" aria-live="polite">
            {messages.map((message) => <ChatMessage key={message.id} message={message} onOpenCitation={setCitation} />)}
            {pending && <>
              <article className="chat-message user" aria-label="You"><div className="chat-prose">{pending}</div></article>
              <p className="chat-thinking"><span className="chat-pulse" aria-hidden="true" />Looking through your materials…</p>
            </>}
          </div>
        ) : !hasMaterials && (
          <div className="chat-thread chat-welcome">
            <ButtonLink variant="primary" href={projectPath}>Add materials</ButtonLink>
          </div>
        )}
      </div>

      {(hasMaterials || messages.length > 0) && (
        <footer className="chat-bottom">
          {error && <p className="chat-warning" role="alert">{error}</p>}
          {hasMaterials ? <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <Textarea variant="plain" rows={1} value={text} readOnly={busy} aria-label="Ask a question" placeholder="Ask a question"
              onChange={(event) => setText(event.target.value)} onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send();
                }
              }} />
            <Button type="submit" variant="primary" size="icon" className="chat-send" disabled={!text.trim() || busy} aria-label="Send question" title="Send question">
              <Icon name="arrow-up" size={17} />
            </Button>
          </form> : <p className="chat-no-materials"><Link href={projectPath}>Add materials</Link> to ask another question.</p>}
        </footer>
      )}

      {panel === "history" && <Modal title="Conversation history" onClose={() => setPanel(null)}>
        <ChatList projectId={project.id} chats={history} currentId={conversation?.id} onSelect={() => setPanel(null)} />
      </Modal>}
      {panel === "settings" && conversation && <NameDialog title="Conversation settings" label="Conversation name" initialName={conversation.title}
        onSave={rename} onDelete={remove} onClose={() => setPanel(null)} />}
      {citation && <SourceDialog projectId={project.id} sourceId={citation.sourceId} version={citation.version} sectionId={citation.sectionId}
        onClose={() => setCitation(null)} />}
    </section>
  );
}

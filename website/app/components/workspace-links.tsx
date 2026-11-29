import type { MouseEvent, ReactNode } from "react";
import type { Chat, Project } from "../lib/api";
import { href, type View } from "../lib/navigation";
import { Icon } from "./icons";

export type Navigate = (view: View) => void;

export function ViewLink({ view, go, children, className, current, label }: { view: View; go: Navigate; children: ReactNode; className?: string; current?: boolean; label?: string }) {
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    go(view);
  }
  return <a href={href(view)} onClick={follow} className={className} aria-current={current ? "page" : undefined} aria-label={label}>{children}</a>;
}

const date = new Intl.DateTimeFormat("ru", { day: "numeric", month: "short" });

export function ChatRows({ chats, projects, go, empty, onManage }: { chats: Chat[]; projects: Project[]; go: Navigate; empty: string; onManage?: (chat: Chat) => void }) {
  if (!chats.length) return <div className="empty-row"><span className="empty-icon"><Icon name="chat" size={19} /></span><p>{empty}</p></div>;
  return <ul className="entity-list">{chats.map(chat => <li key={chat.id}>
    <ViewLink className="entity-row" view={{ screen: "chat", id: chat.id }} go={go}>
      <span className="row-icon"><Icon name="chat" size={17}/></span><span className="row-label"><strong>{chat.title}</strong>
        <small>{projects.find(p => p.id === chat.projectId)?.name ?? "Общий чат"}</small></span>
      <time title="Дата создания чата" dateTime={new Date(chat.createdAt).toISOString()}>{date.format(new Date(chat.createdAt))}</time>
      {!onManage && <Icon name="chevron-right" size={14}/>}
    </ViewLink>
    {onManage && <button type="button" className="icon-button row-manage" aria-label={`Действия с чатом «${chat.title}»`} onClick={() => onManage(chat)}><Icon name="more"/></button>}
  </li>)}</ul>;
}

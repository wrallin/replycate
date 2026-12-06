import Link from "next/link";
import type { getTestChats } from "../../api/chats/server";
import { Icon } from "./icons";

export type TestChats = NonNullable<Awaited<ReturnType<typeof getTestChats>>["data"]>;

export function ChatList({ projectId, chats, currentId, onSelect }: {
  projectId: number;
  chats: TestChats;
  currentId?: number;
  onSelect: () => void;
}) {
  if (!chats.length) return <p className="empty-result">Your conversations will appear here after you ask your first question.</p>;

  return (
    <ul className="entity-list chat-history">
      {chats.map((chat) => (
        <li key={chat.id}>
          <Link className="entity-row" href={`/projects/${projectId}/chats/${chat.id}`} aria-current={chat.id === currentId ? "page" : undefined} onClick={onSelect}>
            <span className="row-icon"><Icon name="chat" size={17} /></span>
            <span className="row-label"><strong>{chat.title}</strong></span>
            <time dateTime={new Date(chat.createdAt).toISOString()}>
              {new Date(chat.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}

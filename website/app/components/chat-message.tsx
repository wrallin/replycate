import type { ReactNode } from "react";
import type { getChatMessages } from "../../api/chats/server";
import { Button } from "./ui/button";

export type ChatMessages = NonNullable<Awaited<ReturnType<typeof getChatMessages>>["data"]>;
export type Citation = { sectionId: number; sourceId: number; version: number; page: string | null; title: string | null };

function isCitation(value: unknown): value is Citation {
  return typeof value === "object" && value !== null
    && "sourceId" in value && Number.isInteger(value.sourceId)
    && "sectionId" in value && Number.isInteger(value.sectionId)
    && "version" in value && Number.isInteger(value.version);
}

function renderCitations(content: string, citations: unknown[], openCitation: (citation: Citation) => void) {
  const prose: ReactNode[] = [];
  let endOfPreviousMarker = 0;
  for (const match of content.matchAll(/\[(\d+)\]/g)) {
    prose.push(content.slice(endOfPreviousMarker, match.index));
    endOfPreviousMarker = match.index + match[0].length;

    const number = Number(match[1]);
    const citation = citations[number - 1];
    if (!isCitation(citation)) {
      prose.push(match[0]);
      continue;
    }

    const source = citation.title || citation.page || "passage";
    prose.push(
      <Button type="button" variant="plain" className="chat-ref" key={match.index}
        aria-label={`Open source ${number}, ${source}`} onClick={() => openCitation(citation)}>
        {match[0]}
      </Button>,
    );
  }
  prose.push(content.slice(endOfPreviousMarker));
  return prose;
}

export function ChatMessage({ message, onOpenCitation, showMissingSources }: {
  message: ChatMessages[number];
  onOpenCitation: (citation: Citation) => void;
  showMissingSources?: boolean;
}) {
  const fromUser = message.role === "USER";
  const citations = Array.isArray(message.citations) ? message.citations : [];
  const prose = fromUser ? message.content : renderCitations(message.content, citations, onOpenCitation);
  const passages = [];
  for (const [index, citation] of citations.entries()) {
    if (isCitation(citation)) passages.push({ citation, number: index + 1 });
  }
  const createdAt = new Date(message.createdAt);
  return (
    <article className={fromUser ? "chat-message user" : "chat-message assistant"}>
      <div className="chat-byline">
        <strong>{fromUser ? "You" : "Product chatbot"}</strong>
        <time suppressHydrationWarning dateTime={createdAt.toISOString()}>
          {createdAt.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}
        </time>
        {showMissingSources && !fromUser && Array.isArray(message.citations) && message.citations.length === 0 && (
          <span className="production-missing">No sources</span>
        )}
      </div>
      <div className="chat-prose">{prose}</div>
      {passages.length > 0 && (
        <details className="chat-passages">
          <summary>Retrieved passages ({passages.length})</summary>
          <div className="chat-sources">
            {passages.map(({ citation, number }) => (
              <Button type="button" size="compact" key={number} onClick={() => onOpenCitation(citation)}>
                <span className="chat-source-number">{number}</span><span>{citation.title || citation.page || "Source passage"}</span>
              </Button>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}

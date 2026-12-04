"use client";

import { useState } from "react";
import type { Citation, Message } from "../../api/types";
import { ChatMessage } from "./chat-message";
import { SourceDialog } from "./source-dialog";
import "./chat.css";
import styles from "./production-chats.module.css";

export function ProductionThread({ projectId, title, messages }: { projectId: number; title: string; messages: Message[] }) {
  const [citation, setCitation] = useState<Citation | null>(null);

  return (
    <section className={styles.thread} aria-labelledby="production-chat-title">
      <h3 id="production-chat-title">{title}</h3>
      {messages.length > 0 ? (
        <div className="chat-thread">
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} onOpenCitation={setCitation} showMissingSources />
          ))}
        </div>
      ) : <p className="empty-result">This conversation has no messages yet.</p>}
      {citation && (
        <SourceDialog
          projectId={projectId}
          sourceId={citation.sourceId}
          version={citation.version}
          sectionId={citation.sectionId}
          onClose={() => setCitation(null)}
        />
      )}
    </section>
  );
}

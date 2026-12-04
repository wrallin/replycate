import { status } from "elysia";
import { db, pool, type Database } from "../../infra/db.ts";
import { readDeployment, readLiveConfig } from "../projects/deployment.ts";
import { answer, type Turn } from "../search/answer.ts";
import { search } from "../search/search.ts";
import type { ChatTitleDto, SendMessageDto } from "./chat.dto.ts";

class ChatService {
  private readonly db: Database;
  private readonly answer: typeof answer;

  constructor(db: Database, answerQuestion: typeof answer) {
    this.db = db;
    this.answer = answerQuestion;
  }

  listTestForProject(projectId: number) {
    return this.db.orm.public.Chat.where({ projectId, ctx: "TEST" }).orderBy(chat => chat.id.desc()).all();
  }

  async listProdForProject(projectId: number, noSources = false) {
    if (!noSources) {
      return this.db.orm.public.Chat.where({ projectId, ctx: "PRODUCTION" }).orderBy(chat => chat.id.desc()).all();
    }

    const result = await pool.query<Awaited<ReturnType<ChatService["get"]>>>(`
      SELECT chat.id, chat."projectId", chat.title, chat.revision, chat."createdAt", chat.ctx
      FROM "Chat" AS chat
      WHERE chat."projectId" = $1 AND chat.ctx = 'PRODUCTION'
        AND EXISTS (
          SELECT 1 FROM "Message" AS message
          WHERE message."chatId" = chat.id
            AND message.role = 'ASSISTANT' AND message.citations::jsonb = '[]'::jsonb
        )
      ORDER BY chat.id DESC
    `, [projectId]);
    return result.rows;
  }

  createForProject(projectId: number, { title }: ChatTitleDto, ctx: "TEST" | "PRODUCTION" = "TEST") {
    return this.db.orm.public.Chat.create({ projectId, title: title.trim(), ctx });
  }

  async get(projectId: number, id: number) {
    const chat = await this.db.orm.public.Chat.first({ projectId, id });
    if (!chat) throw status(404, { error: "Chat not found." });
    return chat;
  }

  async rename(projectId: number, id: number, { title }: ChatTitleDto) {
    const chat = await this.db.orm.public.Chat.where({ projectId, id }).update({ title: title.trim() });
    if (!chat) throw status(404, { error: "Chat not found." });
    return chat;
  }

  async delete(projectId: number, id: number) {
    const deleted = await this.db.orm.public.Chat.where({ projectId, id }).deleteAndCount();
    if (!deleted) throw status(404, { error: "Chat not found." });
  }

  private async chatWithHistory(projectId: number, id: number) {
    const chat = await this.db.orm.public.Chat.where({ projectId, id })
      .include("messages", (messages) => messages.orderBy((message) => message.id.asc())).first();
    if (!chat) throw status(404, { error: "Chat not found." });
    return chat;
  }

  async listMessages(projectId: number, chatId: number) {
    const chat = await this.chatWithHistory(projectId, chatId);
    return chat.messages;
  }

  async sendMessage(projectId: number, chatId: number, body: SendMessageDto) {
    const content = body.content.trim();
    const chat = await this.chatWithHistory(projectId, chatId);
    const history: Turn[] = chat.messages.map((message) => ({
      role: message.role === "USER" ? "user" : "assistant",
      content: message.content,
    }));
    let config;
    if (chat.ctx === "PRODUCTION") {
      config = await readLiveConfig(projectId);
    } else {
      const deployment = await readDeployment(projectId);
      config = deployment.staged;
    }

    const passages = await search(content, projectId, config.materials);
    const reply = await this.answer(content, history, config.systemPrompt, passages);

    const updatedChat = await this.db.orm.public.Chat
      .where({ projectId, id: chatId, revision: chat.revision })
      .include("messages", messages => messages.orderBy(message => message.id.desc()).limit(2))
      .update({
        revision: chat.revision + 1,
        messages: messages => messages.create([
          { role: "USER", content },
          { role: "ASSISTANT", content: reply.answer, citations: reply.citations },
        ]),
      });

    if (!updatedChat) {
      await this.get(projectId, chatId);
      throw status(409, { error: "This chat has new messages. Refresh the conversation and send your question again." });
    }
    const [assistant, user] = updatedChat.messages;
    return { user, assistant };
  }
}

export const chatService = new ChatService(db, answer);

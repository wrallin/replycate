import { status } from "elysia";
import type { Database, SqlClient } from "../../infra/db.ts";
import type { DeploymentService } from "../projects/deployment.service.ts";
import type { SearchService, Turn } from "../search/search.service.ts";
import type { ChatTitleDto, SendMessageDto } from "./chat.dto.ts";

type ChatContext = "TEST" | "PRODUCTION";

export class ChatService {
  private readonly db: Database;
  private readonly sql: SqlClient;
  private readonly deployment: DeploymentService;
  private readonly search: SearchService;

  constructor(db: Database, sql: SqlClient, deployment: DeploymentService, search: SearchService) {
    this.db = db;
    this.sql = sql;
    this.deployment = deployment;
    this.search = search;
  }

  async listTestForProject(projectId: number) {
    return this.db.orm.public.Chat.where({ projectId, ctx: "TEST" }).orderBy(chat => chat.id.desc()).all();
  }

  async listProdForProject(projectId: number, noSources = false) {
    if (!noSources) {
      return this.db.orm.public.Chat.where({ projectId, ctx: "PRODUCTION" }).orderBy(chat => chat.id.desc()).all();
    }

    const result = await this.sql.query<Awaited<ReturnType<ChatService["get"]>>>(`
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

  async createForProject(
    projectId: number,
    { title }: ChatTitleDto,
    ctx: ChatContext = "TEST",
    database: Pick<Database, "orm"> = this.db,
  ) {
    return database.orm.public.Chat.create({ projectId, title: title.trim(), ctx });
  }

  async get(projectId: number, id: number, ctx?: ChatContext) {
    const chat = await this.db.orm.public.Chat.first({ projectId, id, ...(ctx && { ctx }) });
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

  private async chatWithHistory(projectId: number, id: number, ctx?: ChatContext) {
    const chat = await this.db.orm.public.Chat.where({ projectId, id, ...(ctx && { ctx }) })
      .include("messages", (messages) => messages.orderBy((message) => message.id.asc())).first();
    if (!chat) throw status(404, { error: "Chat not found." });
    return chat;
  }

  async listMessages(projectId: number, chatId: number, ctx?: ChatContext) {
    const chat = await this.chatWithHistory(projectId, chatId, ctx);
    return chat.messages;
  }

  async sendMessage(projectId: number, chatId: number, body: SendMessageDto, ctx?: ChatContext) {
    const content = body.content.trim();
    const chat = await this.chatWithHistory(projectId, chatId, ctx);
    const history: Turn[] = chat.messages.map((message) => ({
      role: message.role === "USER" ? "user" : "assistant",
      content: message.content,
    }));
    const config = chat.ctx === "PRODUCTION"
      ? await this.deployment.readLiveConfig(projectId)
      : (await this.deployment.readDeployment(projectId)).staged;

    const passages = await this.search.findPassages(content, projectId, config.materials);
    const reply = await this.search.answer(content, history, config.systemPrompt, passages);

    const updatedChat = await this.db.orm.public.Chat
      .where({ projectId, id: chatId, revision: chat.revision, ...(ctx && { ctx }) })
      .include("messages", messages => messages.orderBy(message => message.id.desc()).limit(2))
      .update({
        revision: chat.revision + 1,
        messages: messages => messages.create([
          { role: "USER", content },
          { role: "ASSISTANT", content: reply.answer, citations: reply.citations },
        ]),
      });

    if (!updatedChat) {
      await this.get(projectId, chatId, ctx);
      throw status(409, { error: "This chat has new messages. Refresh the conversation and send your question again." });
    }
    const [assistant, user] = updatedChat.messages;
    return { user, assistant };
  }
}

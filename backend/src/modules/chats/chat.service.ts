import { Conflict, NotFound } from "../../errors.ts";
import type { Database } from "../../infra/db.ts";
import type { answer, Turn } from "../search/answer.ts";
import type { ChatTitleDto, SendMessageDto } from "./chat.dto.ts";

export class ChatService {
  private readonly db: Database;
  private readonly answer: typeof answer;

  constructor(db: Database, answerQuestion: typeof answer) {
    this.db = db;
    this.answer = answerQuestion;
  }

  list() {
    return this.db.orm.public.Chat.where((chat) => chat.projectId.isNull()).orderBy((chat) => chat.id.desc()).all();
  }

  create({ title }: ChatTitleDto) {
    return this.db.orm.public.Chat.create({ title: title.trim() });
  }

  async listForProject(projectId: number) {
    const project = await this.db.orm.public.Project.where({ id: projectId })
      .include("chats", (chats) => chats.orderBy((chat) => chat.id.desc())).first();
    if (!project) throw new NotFound("Проект не найден.");
    return project.chats;
  }

  createForProject(projectId: number, { title }: ChatTitleDto) {
    return this.db.transaction(async (tx) => {
      const project = await tx.orm.public.Project.where({ id: projectId }).forKeyShare().first();
      if (!project) throw new NotFound("Проект не найден.");
      return tx.orm.public.Chat.create({ projectId, title: title.trim() });
    });
  }

  async get(id: number) {
    const chat = await this.db.orm.public.Chat.first({ id });
    if (!chat) throw new NotFound("Чат не найден.");
    return chat;
  }

  async rename(id: number, { title }: ChatTitleDto) {
    const chat = await this.db.orm.public.Chat.where({ id }).update({ title: title.trim() });
    if (!chat) throw new NotFound("Чат не найден.");
    return chat;
  }

  async delete(id: number) {
    const deleted = await this.db.orm.public.Chat.where({ id }).delete();
    if (!deleted) throw new NotFound("Чат не найден.");
  }

  private async chatWithHistory(id: number) {
    const chat = await this.db.orm.public.Chat.where({ id })
      .include("messages", (messages) => messages.orderBy((message) => message.id.asc())).first();
    if (!chat) throw new NotFound("Чат не найден.");
    return chat;
  }

  async listMessages(chatId: number) {
    const chat = await this.chatWithHistory(chatId);
    return chat.messages;
  }

  async sendMessage(chatId: number, body: SendMessageDto) {
    const content = body.content.trim();
    const chat = await this.chatWithHistory(chatId);
    const history: Turn[] = chat.messages.map((message) => ({
      role: message.role === "USER" ? "user" : "assistant",
      content: message.content,
    }));
    const result = await this.answer(content, history, chat.projectId);

    return this.db.transaction(async (tx) => {
      const lockedChat = await tx.orm.public.Chat.where({ id: chatId }).forUpdate().first();
      if (!lockedChat) throw new NotFound("Чат не найден.");
      // Another request may have appended a reply while the model was generating.
      const latest = await tx.orm.public.Message.where({ chatId })
        .select("id").orderBy((message) => message.id.desc()).first();
      if (latest?.id !== chat.messages.at(-1)?.id) {
        throw new Conflict("В чате появились новые сообщения. Обновите историю и отправьте сообщение снова.");
      }
      const user = await tx.orm.public.Message.create({ chatId, role: "USER", content });
      const assistant = await tx.orm.public.Message.create({
        chatId, role: "ASSISTANT", content: result.answer, citations: result.citations,
      });
      return { user, assistant };
    });
  }
}

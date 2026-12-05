import { createHash, randomBytes, randomUUID } from "node:crypto";
import { status } from "elysia";
import type { Database } from "../../../infra/db.ts";
import type { ChatService } from "../../chats/chat.service.ts";
import type { SendMessageDto } from "../../chats/chat.dto.ts";

const sessionLifetime = 24 * 60 * 60 * 1000;
const quotaWindow = 60 * 60 * 1000;
const sessionsPerHour = 60;
const messagesPerHour = 240;
const messagesPerSession = 30;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const settingsFields = ["id", "enabled"] as const;

type Session = { tokenHash: string; widgetId: string; chatId: number; projectId: number };

function visitorMessage(message: { id: number; role: string; content: string; citations: unknown }) {
  const citationCount = Array.isArray(message.citations) ? message.citations.length : 0;
  const content = message.role === "ASSISTANT" && citationCount
    ? message.content.replace(/[ \t]*\[([1-9]\d*)\]/g, (marker, number: string) =>
      Number(number) <= citationCount ? "" : marker)
    : message.content;
  return { id: message.id, role: message.role, content };
}

function invalidSession() {
  return status(401, { error: "This chat session is unavailable. Start a new chat." });
}

export class WidgetService {
  private readonly db: Database;
  private readonly chats: ChatService;

  constructor(db: Database, chats: ChatService) {
    this.db = db;
    this.chats = chats;
  }

  async getSettings(projectId: number) {
    const widget = await this.db.orm.public.Widget.where({ projectId }).select(...settingsFields).first();
    return { widgetId: widget?.id ?? null, enabled: widget?.enabled ?? false };
  }

  async setEnabled(projectId: number, ownerId: number, enabled: boolean) {
    return this.db.transaction(async tx => {
      const project = await tx.orm.public.Project.where({ id: projectId, ownerId }).select("id").forNoKeyUpdate().first();
      if (!project) throw status(404, { error: "Project not found." });

      const widgets = tx.orm.public.Widget.where({ projectId }).select(...settingsFields);
      const existing = await widgets.forNoKeyUpdate().first();
      if (!existing) {
        if (!enabled) return { widgetId: null, enabled: false };
        const widget = await tx.orm.public.Widget.select(...settingsFields).create({ id: randomUUID(), projectId, enabled });
        return { widgetId: widget.id, enabled: widget.enabled };
      }

      if (existing.enabled !== enabled) {
        await widgets.update({ enabled });
        if (!enabled) await tx.orm.public.WidgetSession.where({ widgetId: existing.id }).deleteAndCount();
      }
      return { widgetId: existing.id, enabled };
    });
  }

  async createSession(widgetId: string) {
    return this.db.transaction(async tx => {
      const widgets = tx.orm.public.Widget.where({ id: widgetId });
      const widget = await widgets.forNoKeyUpdate().first();
      if (!widget?.enabled || !await this.hasOwner(tx, widget.projectId)) {
        throw status(404, { error: "This chat widget is unavailable." });
      }

      const now = new Date();
      await widgets.update(this.consumeQuota(widget, "sessionCount", now));
      await tx.orm.public.WidgetSession.where({ widgetId }).where(session => session.expiresAt.lte(now)).deleteAndCount();

      const chat = await this.chats.createForProject(widget.projectId, { title: "Website chat" }, "PRODUCTION", tx);
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(now.getTime() + sessionLifetime);
      await tx.orm.public.WidgetSession.create({ tokenHash: hashToken(token), widgetId, chatId: chat.id, expiresAt });
      return { token, expiresAt: expiresAt.toISOString() };
    });
  }

  async validateSession(token: string | undefined): Promise<Session> {
    if (!token || !/^[\w-]{43}$/.test(token)) throw invalidSession();
    const tokenHash = hashToken(token);
    const session = await this.db.orm.public.WidgetSession.where({ tokenHash })
      .where(session => session.expiresAt.gt(new Date()))
      .select("chatId", "widgetId")
      .include("widget", widgets => widgets.select("enabled", "projectId"))
      .first();
    if (!session?.widget?.enabled || !await this.hasOwner(this.db, session.widget.projectId)) throw invalidSession();
    return { tokenHash, widgetId: session.widgetId, chatId: session.chatId, projectId: session.widget.projectId };
  }

  async listMessages(session: Session) {
    const messages = await this.chats.listMessages(session.projectId, session.chatId, "PRODUCTION");
    return messages.map(visitorMessage);
  }

  async sendMessage(session: Session, body: SendMessageDto) {
    await this.db.transaction(async tx => {
      const widgets = tx.orm.public.Widget.where({ id: session.widgetId, projectId: session.projectId });
      const widget = await widgets.forNoKeyUpdate().first();
      if (!widget?.enabled || !await this.hasOwner(tx, session.projectId)) throw invalidSession();

      const now = new Date();
      const sessions = tx.orm.public.WidgetSession.where({ tokenHash: session.tokenHash, chatId: session.chatId })
        .where(session => session.expiresAt.gt(now));
      const current = await sessions.select("messageCount").forNoKeyUpdate().first();
      if (!current) throw invalidSession();
      if (current.messageCount >= messagesPerSession) {
        throw status(429, { error: "This chat has reached its message limit. Start a new chat.", code: "SESSION_LIMIT" });
      }

      await widgets.update(this.consumeQuota(widget, "messageCount", now));
      await sessions.update({ messageCount: current.messageCount + 1 });
    });

    const result = await this.chats.sendMessage(session.projectId, session.chatId, body, "PRODUCTION");
    return { user: visitorMessage(result.user), assistant: visitorMessage(result.assistant) };
  }

  private async hasOwner(database: Pick<Database, "orm">, projectId: number) {
    const project = await database.orm.public.Project.where({ id: projectId }).select("ownerId").first();
    return project?.ownerId != null;
  }

  private consumeQuota(
    widget: { windowStartedAt: Date | null; sessionCount: number; messageCount: number },
    counter: "sessionCount" | "messageCount",
    now: Date,
  ) {
    const active = widget.windowStartedAt && now.getTime() - widget.windowStartedAt.getTime() < quotaWindow;
    const limits = { sessionCount: sessionsPerHour, messageCount: messagesPerHour };
    const counts = active ? { sessionCount: widget.sessionCount, messageCount: widget.messageCount }
      : { sessionCount: 0, messageCount: 0 };
    if (counts[counter] >= limits[counter]) throw status(429, { error: "This chat is busy. Please try again later." });
    counts[counter]++;
    return { ...counts, windowStartedAt: active ? widget.windowStartedAt : now };
  }
}

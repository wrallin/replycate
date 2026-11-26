import { Elysia } from "elysia";
import { db } from "../../infra/db.ts";
import { answer } from "../search/answer.ts";
import { ChatService } from "./chat.service.ts";

export const chatModule = new Elysia({ name: "chats.service" })
  .decorate("chatService", new ChatService(db, answer));

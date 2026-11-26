import { Elysia, status } from "elysia";
import { ProjectParamsDto } from "../projects/project.dto.ts";
import { ChatParamsDto, ChatTitleDto, SendMessageDto } from "./chat.dto.ts";
import { chatModule } from "./chat.module.ts";

export const chatController = new Elysia({ name: "chats.controller" })
  .use(chatModule)
  .get("/chats", ({ chatService }) => chatService.list())
  .post("/chats", async ({ chatService, body }) => status(201, await chatService.create(body)), {
    body: ChatTitleDto,
  })
  .get("/projects/:projectId/chats", ({ chatService, params }) => chatService.listForProject(params.projectId), {
    params: ProjectParamsDto,
  })
  .post("/projects/:projectId/chats", async ({ chatService, params, body }) =>
    status(201, await chatService.createForProject(params.projectId, body)), { params: ProjectParamsDto, body: ChatTitleDto })
  .get("/chats/:chatId", ({ chatService, params }) => chatService.get(params.chatId), { params: ChatParamsDto })
  .patch("/chats/:chatId", ({ chatService, params, body }) => chatService.rename(params.chatId, body), {
    params: ChatParamsDto, body: ChatTitleDto,
  })
  .delete("/chats/:chatId", async ({ chatService, params }) => {
    await chatService.delete(params.chatId);
    return status(204);
  }, { params: ChatParamsDto })
  .get("/chats/:chatId/messages", ({ chatService, params }) => chatService.listMessages(params.chatId), {
    params: ChatParamsDto,
  })
  .post("/chats/:chatId/messages", async ({ chatService, params, body }) =>
    status(201, await chatService.sendMessage(params.chatId, body)), { params: ChatParamsDto, body: SendMessageDto });

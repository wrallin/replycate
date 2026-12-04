import { Elysia, status } from "elysia";
import { requireProject } from "../projects/project.middleware.ts";
import { ChatParamsDto, ChatTitleDto, ProductionChatsQueryDto, SendMessageDto } from "./chat.dto.ts";
import { chatService } from "./chat.service.ts";

export const chatController = new Elysia({ name: "chats.controller" })
  .use(requireProject)
  .get("/projects/:projectId/chats/test", async ({ params }) => chatService.listTestForProject(params.projectId))
  .get("/projects/:projectId/chats/prod", async ({ params, query }) =>
    chatService.listProdForProject(params.projectId, query.noSources === "1"), {
    query: ProductionChatsQueryDto,
  })
  .post("/projects/:projectId/chats/prod", async ({ params, body }) =>
    status(201, await chatService.createForProject(params.projectId, body, "PRODUCTION")), {
    body: ChatTitleDto,
  })
  .post("/projects/:projectId/chats", async ({ params, body }) =>
    status(201, await chatService.createForProject(params.projectId, body)), { body: ChatTitleDto })
  .get("/projects/:projectId/chats/:chatId", async ({ params }) => chatService.get(params.projectId, params.chatId), {
    params: ChatParamsDto,
  })
  .patch("/projects/:projectId/chats/:chatId", async ({ params, body }) => chatService.rename(params.projectId, params.chatId, body), {
    params: ChatParamsDto, body: ChatTitleDto,
  })
  .delete("/projects/:projectId/chats/:chatId", async ({ params }) => {
    await chatService.delete(params.projectId, params.chatId);
    return status(204);
  }, { params: ChatParamsDto })
  .get("/projects/:projectId/chats/:chatId/messages", async ({ params }) => chatService.listMessages(params.projectId, params.chatId), {
    params: ChatParamsDto,
  })
  .post("/projects/:projectId/chats/:chatId/messages", async ({ params, body }) =>
    status(201, await chatService.sendMessage(params.projectId, params.chatId, body)), { params: ChatParamsDto, body: SendMessageDto });

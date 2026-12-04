import { Elysia, status } from "elysia";
import { container } from "../../infra/container.ts";
import { requireProject } from "../projects/project.middleware.ts";
import { ChatParamsDto, ChatTitleDto, ProductionChatsQueryDto, SendMessageDto } from "./chat.dto.ts";
import { ChatService } from "./chat.service.ts";

const chatService = container.get(ChatService);

export const chatController = new Elysia({ name: "chats.controller" })
  .use(requireProject)
  .get("/projects/:projectId/chats/test", async ({ project }) => chatService.listTestForProject(project.id))
  .get("/projects/:projectId/chats/prod", async ({ project, query }) =>
    chatService.listProdForProject(project.id, query.noSources === "1"), {
    query: ProductionChatsQueryDto,
  })
  .post("/projects/:projectId/chats/prod", async ({ project, body }) =>
    status(201, await chatService.createForProject(project.id, body, "PRODUCTION")), {
    body: ChatTitleDto,
  })
  .post("/projects/:projectId/chats", async ({ project, body }) =>
    status(201, await chatService.createForProject(project.id, body)), { body: ChatTitleDto })
  .get("/projects/:projectId/chats/:chatId", async ({ project, params }) => chatService.get(project.id, params.chatId), {
    params: ChatParamsDto,
  })
  .patch("/projects/:projectId/chats/:chatId", async ({ project, params, body }) => chatService.rename(project.id, params.chatId, body), {
    params: ChatParamsDto, body: ChatTitleDto,
  })
  .delete("/projects/:projectId/chats/:chatId", async ({ project, params }) => {
    await chatService.delete(project.id, params.chatId);
    return status(204);
  }, { params: ChatParamsDto })
  .get("/projects/:projectId/chats/:chatId/messages", async ({ project, params }) => chatService.listMessages(project.id, params.chatId), {
    params: ChatParamsDto,
  })
  .post("/projects/:projectId/chats/:chatId/messages", async ({ project, params, body }) =>
    status(201, await chatService.sendMessage(project.id, params.chatId, body)), { params: ChatParamsDto, body: SendMessageDto });

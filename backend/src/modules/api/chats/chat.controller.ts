import { Elysia, status } from "elysia";
import { container } from "../../../infra/container.ts";
import { ChatParamsDto, ChatTitleDto, SendMessageDto } from "../../chats/chat.dto.ts";
import { ChatService } from "../../chats/chat.service.ts";
import { requireApiProject } from "../api.middleware.ts";

const chatService = container.get(ChatService);

export const publicChatController = new Elysia({ name: "api.chats.controller", prefix: "/v1/projects/:projectId/chats" })
  .use(requireApiProject)
  .get("/", async ({ project }) => chatService.listProdForProject(project.id))
  .post("/", async ({ project, body }) =>
    status(201, await chatService.createForProject(project.id, body, "PRODUCTION")), { body: ChatTitleDto })
  .get("/:chatId", async ({ project, params }) => chatService.get(project.id, params.chatId, "PRODUCTION"), {
    params: ChatParamsDto,
  })
  .get("/:chatId/messages", async ({ project, params }) => chatService.listMessages(project.id, params.chatId, "PRODUCTION"), {
    params: ChatParamsDto,
  })
  .post("/:chatId/messages", async ({ project, params, body }) =>
    status(201, await chatService.sendMessage(project.id, params.chatId, body, "PRODUCTION")), {
    params: ChatParamsDto, body: SendMessageDto,
  });

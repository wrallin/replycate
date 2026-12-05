import { Elysia, status } from "elysia";
import { container } from "../../infra/container.ts";
import { requireAuth } from "../auth/auth.middleware.ts";
import { ApiKeyParamsDto, CreateApiKeyDto, UpdateApiKeyDto } from "./api.dto.ts";
import { ApiService } from "./api.service.ts";
import { publicChatController } from "./chats/chat.controller.ts";
import { widgetController } from "./widget/widget.controller.ts";

const apiService = container.get(ApiService);

const apiKeyController = new Elysia({ name: "api.keys.controller", prefix: "/api-keys" })
  .use(requireAuth)
  .get("/", async ({ userId }) => apiService.list(userId))
  .post("/", async ({ userId, body }) => status(201, await apiService.create(userId, body.ttl)), {
    body: CreateApiKeyDto,
  })
  .patch("/:keyId", async ({ userId, params, body }) => apiService.update(userId, params.keyId, body.ttl), {
    params: ApiKeyParamsDto, body: UpdateApiKeyDto,
  })
  .delete("/:keyId", async ({ userId, params }) => {
    await apiService.delete(userId, params.keyId);
    return status(204);
  }, { params: ApiKeyParamsDto });

export const apiController = new Elysia({ name: "api.controller" })
  .use(apiKeyController)
  .use(publicChatController)
  .use(widgetController);

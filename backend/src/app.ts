import { Elysia } from "elysia";
import { AIError } from "./infra/ai.ts";
import { apiController } from "./modules/api/api.controller.ts";
import { authController } from "./modules/auth/auth.controller.ts";
import { chatController } from "./modules/chats/chat.controller.ts";
import { projectController } from "./modules/projects/project.controller.ts";
import { autotestsController } from "./modules/projects/autotests/autotests.controller.ts";
import { sourceController } from "./modules/sources/source.controller.ts";

// Elysia 1.4.32 cannot coerce Bun's native route params (elysiajs/elysia#2045).
export const app = new Elysia({ prefix: "/api", systemRouter: false })
  .onError(({ code, error, status }) => {
    if (error instanceof AIError) {
      console.error(error);
      return status(503, { error: "The AI service is unavailable. Try again later." });
    }
    if (code !== "VALIDATION" && code !== "PARSE" && code !== 401) console.error(error, code);
  })
  .use(authController)
  .use(projectController)
  .use(autotestsController)
  .use(chatController)
  .use(sourceController)
  .use(apiController);

export type App = typeof app;

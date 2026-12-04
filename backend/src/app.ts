import { node } from "@elysia/node";
import { Elysia } from "elysia";
import { AIError } from "./infra/ai.ts";
import { authController } from "./modules/auth/auth.controller.ts";
import { chatController } from "./modules/chats/chat.controller.ts";
import { projectController } from "./modules/projects/project.controller.ts";
import { autotestsController } from "./modules/projects/autotests/autotests.controller.ts";
import { sourceController } from "./modules/sources/source.controller.ts";

export const app = new Elysia({ adapter: node(), prefix: "/api" })
  .onRequest(({ request, status }) => {
    const { method } = request;
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

    const site = request.headers.get("sec-fetch-site");
    if (site === "cross-site" || site === "same-site") {
      return status(403, { error: "This request must come from the same site." });
    }
  })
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
  .use(sourceController);

export type App = typeof app;

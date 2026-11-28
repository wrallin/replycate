import { node } from "@elysia/node";
import { Elysia } from "elysia";
import { checkDatabase } from "./infra/db.ts";
import { dataController } from "./modules/data/data.controller.ts";
import { projectController } from "./modules/projects/project.controller.ts";
import { sourceController } from "./modules/sources/source.controller.ts";
import { chatController } from "./modules/chats/chat.controller.ts";

export const app = new Elysia({ adapter: node(), prefix: "/api" })
  .onError(({ code, error, status }) => {
    console.error(error, code);
    return status(500, { error: "ошибка", code });
  })
  .get("/health", async ({ status }) => {
    try {
      await checkDatabase();
      return { database: "connected" } as const;
    } catch (error) {
      console.error("Database health check failed", error);
      return status(503, { database: "unavailable" } as const);
    }
  })
  .use(dataController)
  .use(projectController)
  .use(sourceController)
  .use(chatController);

export type App = typeof app;

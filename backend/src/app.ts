import { node } from "@elysia/node";
import { Elysia } from "elysia";
import { checkDatabase } from "./infra/db.ts";
import { projectController } from "./modules/projects/project.controller.ts";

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
  .use(projectController);

export type App = typeof app;

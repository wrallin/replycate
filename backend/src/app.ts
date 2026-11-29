import { node } from "@elysia/node";
import { Elysia } from "elysia";
import { dataController } from "./modules/data/data.controller.ts";
import { projectController } from "./modules/projects/project.controller.ts";
import { sourceController } from "./modules/sources/source.controller.ts";
import { chatController } from "./modules/chats/chat.controller.ts";

export const app = new Elysia({ adapter: node(), prefix: "/api" })
  .onError(({ code, error, status }) => {
    console.error(error, code);
    return status(500, { error: "ошибка", code });
  })
  .use(dataController)
  .use(projectController)
  .use(sourceController)
  .use(chatController);

export type App = typeof app;

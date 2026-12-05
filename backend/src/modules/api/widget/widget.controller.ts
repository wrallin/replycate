import { Elysia, status } from "elysia";
import { container } from "../../../infra/container.ts";
import { getBearerToken } from "../../auth/auth.middleware.ts";
import { requireProject } from "../../projects/project.middleware.ts";
import { WidgetMessageDto, WidgetParamsDto, WidgetSettingsDto } from "./widget.dto.ts";
import { WidgetService } from "./widget.service.ts";

const widgetService = container.get(WidgetService);

const widgetSettingsController = new Elysia({ name: "widget.settings.controller" })
  .use(requireProject)
  .get("/projects/:projectId/widget", async ({ project }) => widgetService.getSettings(project.id))
  .put("/projects/:projectId/widget", async ({ project, userId, body }) =>
    widgetService.setEnabled(project.id, userId, body.enabled), { body: WidgetSettingsDto });

const requireWidgetSession = new Elysia({ name: "widget.session.middleware" })
  .resolve({ as: "scoped" }, async ({ headers, set }) => {
    set.headers["cache-control"] = "no-store";
    return { session: await widgetService.validateSession(getBearerToken(headers.authorization)) };
  });

const widgetMessagesController = new Elysia({ name: "widget.messages.controller", prefix: "/widget" })
  .use(requireWidgetSession)
  .get("/messages", async ({ session }) => widgetService.listMessages(session))
  .post("/messages", async ({ session, body }) => status(201, await widgetService.sendMessage(session, body)), {
    body: WidgetMessageDto,
  });

export const widgetController = new Elysia({ name: "widget.controller" })
  .post("/widget/:widgetId/sessions", async ({ params, set }) => {
    set.headers["cache-control"] = "no-store";
    return status(201, await widgetService.createSession(params.widgetId));
  }, { params: WidgetParamsDto })
  .use(widgetSettingsController)
  .use(widgetMessagesController);

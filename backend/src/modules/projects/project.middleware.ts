import { Elysia } from "elysia";
import { requireAuth } from "../auth/auth.middleware.ts";
import { ProjectParamsDto } from "./project.dto.ts";
import { projectService } from "./project.service.ts";

export const requireProject = new Elysia({ name: "projects.middleware" })
  .use(requireAuth)
  .guard({ schema: "standalone", params: ProjectParamsDto })
  .resolve(async ({ userId, params }) => ({
    project: await projectService.requireOwnedProject(userId, params.projectId),
  }))
  .as("scoped");

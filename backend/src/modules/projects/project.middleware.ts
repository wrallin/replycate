import { Elysia } from "elysia";
import { container } from "../../infra/container.ts";
import { requireAuth } from "../auth/auth.middleware.ts";
import { ProjectParamsDto } from "./project.dto.ts";
import { ProjectService } from "./project.service.ts";

const projectService = container.get(ProjectService);

export const requireProject = new Elysia({ name: "projects.middleware" })
  .use(requireAuth)
  .guard({ schema: "standalone", params: ProjectParamsDto })
  .resolve(async ({ userId, params }) => ({
    project: await projectService.requireOwnedProject(userId, params.projectId),
  }))
  .as("scoped");

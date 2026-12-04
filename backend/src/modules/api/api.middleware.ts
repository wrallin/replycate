import { Elysia } from "elysia";
import { container } from "../../infra/container.ts";
import { getBearerToken } from "../auth/auth.middleware.ts";
import { ProjectParamsDto } from "../projects/project.dto.ts";
import { ProjectService } from "../projects/project.service.ts";
import { ApiService } from "./api.service.ts";

const apiService = container.get(ApiService);
const projectService = container.get(ProjectService);

const requireApiKey = new Elysia({ name: "api-key.middleware" })
  .resolve({ as: "scoped" }, async ({ headers, set }) => {
    set.headers["cache-control"] = "no-store";
    return { userId: await apiService.validateKey(getBearerToken(headers.authorization)) };
  });

export const requireApiProject = new Elysia({ name: "api.projects.middleware" })
  .use(requireApiKey)
  .guard({ schema: "standalone", params: ProjectParamsDto })
  .resolve(async ({ userId, params }) => ({
    project: await projectService.requireOwnedProject(userId, params.projectId),
  }))
  .as("scoped");

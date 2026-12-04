import { Elysia, status } from "elysia";
import { requireAuth } from "../auth/auth.middleware.ts";
import { SearchQueryDto } from "../search/search.dto.ts";
import { deployProject, reviewDeployment } from "./deployment.ts";
import { DeploymentRevisionDto, ProjectNameDto, ProjectParamsDto, ProjectSystemPromptDto } from "./project.dto.ts";
import { projectService } from "./project.service.ts";

export const projectController = new Elysia({ name: "projects.controller" })
  .use(requireAuth)
  .get("/projects", async ({ userId }) => projectService.list(userId))
  .post("/projects", async ({ userId, body }) => status(201, await projectService.create(userId, body)), {
    body: ProjectNameDto,
  })
  .get("/projects/:projectId", async ({ userId, params }) => projectService.get(userId, params.projectId), {
    params: ProjectParamsDto,
  })
  .patch("/projects/:projectId", async ({ userId, params, body }) => projectService.rename(userId, params.projectId, body), {
    params: ProjectParamsDto, body: ProjectNameDto,
  })
  .put("/projects/:projectId/system-prompt", async ({ userId, params, body }) => {
    await projectService.setSystemPrompt(userId, params.projectId, body.systemPrompt);
    return status(204);
  }, { params: ProjectParamsDto, body: ProjectSystemPromptDto })
  .get("/projects/:projectId/deployment", ({ userId, params }) => reviewDeployment(params.projectId, userId), {
    params: ProjectParamsDto,
  })
  .post("/projects/:projectId/publish", async ({ userId, params, body }) => {
    await deployProject(params.projectId, userId, body.revision);
    return status(204);
  }, { params: ProjectParamsDto, body: DeploymentRevisionDto })
  .delete("/projects/:projectId", async ({ userId, params }) => {
    await projectService.delete(userId, params.projectId);
    return status(204);
  }, { params: ProjectParamsDto })
  .get("/projects/:projectId/search", async ({ userId, params, query }) =>
    projectService.search(userId, params.projectId, query.query, query.limit), { params: ProjectParamsDto, query: SearchQueryDto });

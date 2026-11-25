import { Elysia, status } from "elysia";
import { SearchQueryDto } from "../search/search.dto.ts";
import { ProjectNameDto, ProjectParamsDto } from "./project.dto.ts";
import { projectModule } from "./project.module.ts";

export const projectController = new Elysia({ name: "projects.controller" })
  .use(projectModule)
  .get("/projects", ({ projectService }) => projectService.list())
  .post("/projects", async ({ projectService, body }) => status(201, await projectService.create(body)), {
    body: ProjectNameDto,
  })
  .get("/projects/:projectId", ({ projectService, params }) => projectService.get(params.projectId), {
    params: ProjectParamsDto,
  })
  .patch("/projects/:projectId", ({ projectService, params, body }) => projectService.rename(params.projectId, body), {
    params: ProjectParamsDto, body: ProjectNameDto,
  })
  .delete("/projects/:projectId", async ({ projectService, params }) => {
    await projectService.delete(params.projectId);
    return status(204);
  }, { params: ProjectParamsDto })
  .get("/projects/:projectId/search", ({ projectService, params, query }) =>
    projectService.search(params.projectId, query.query, query.limit), { params: ProjectParamsDto, query: SearchQueryDto });

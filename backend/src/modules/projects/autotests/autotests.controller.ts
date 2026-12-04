import { Elysia, status } from "elysia";
import { container } from "../../../infra/container.ts";
import { DeploymentRevisionDto } from "../project.dto.ts";
import { AutotestDto, AutotestParamsDto } from "./autotests.dto.ts";
import { requireProject } from "../project.middleware.ts";
import { AutotestService } from "./autotests.service.ts";

const autotestService = container.get(AutotestService);

export const autotestsController = new Elysia({ name: "projects.autotests.controller" })
  .use(requireProject)
  .get("/projects/:projectId/tests", async ({ project }) => autotestService.list(project.id))
  .post("/projects/:projectId/tests", async ({ project, body }) =>
    status(201, await autotestService.create(project.id, body)), { body: AutotestDto })
  .put("/projects/:projectId/tests/:autotestId", async ({ project, params, body }) =>
    autotestService.update(project.id, params.autotestId, body), { params: AutotestParamsDto, body: AutotestDto })
  .delete("/projects/:projectId/tests/:autotestId", async ({ project, params }) => {
    await autotestService.delete(project.id, params.autotestId);
    return status(204);
  }, { params: AutotestParamsDto })
  .post("/projects/:projectId/tests/:autotestId/run", async ({ project, params, body }) =>
    autotestService.run(project.id, params.autotestId, body), { params: AutotestParamsDto, body: DeploymentRevisionDto });

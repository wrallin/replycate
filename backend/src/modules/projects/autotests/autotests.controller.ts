import { Elysia, status } from "elysia";
import { DeploymentRevisionDto } from "../project.dto.ts";
import { AutotestDto, AutotestParamsDto } from "./autotests.dto.ts";
import { requireProject } from "../project.middleware.ts";
import { createAutotest, deleteAutotest, editAutotest, listAutotests, runAutotest } from "./autotests.service.ts";

export const autotestsController = new Elysia({ name: "projects.autotests.controller" })
  .use(requireProject)
  .get("/projects/:projectId/tests", async ({ project }) => listAutotests(project.id))
  .post("/projects/:projectId/tests", async ({ project, body }) =>
    status(201, await createAutotest(project.id, body)), { body: AutotestDto })
  .put("/projects/:projectId/tests/:autotestId", async ({ project, params, body }) =>
    editAutotest(project.id, params.autotestId, body), { params: AutotestParamsDto, body: AutotestDto })
  .delete("/projects/:projectId/tests/:autotestId", async ({ project, params }) => {
    await deleteAutotest(project.id, params.autotestId);
    return status(204);
  }, { params: AutotestParamsDto })
  .post("/projects/:projectId/tests/:autotestId/run", async ({ project, params, body }) =>
    runAutotest(project.id, params.autotestId, body), { params: AutotestParamsDto, body: DeploymentRevisionDto });

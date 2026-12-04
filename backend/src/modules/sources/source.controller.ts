import { Elysia, status } from "elysia";
import { container } from "../../infra/container.ts";
import { DocumentInputDto } from "../../http/document.dto.ts";
import { requireProject } from "../projects/project.middleware.ts";
import { ArchiveSourcesDto, SourceParamsDto, SourceVersionParamsDto } from "./source.dto.ts";
import { SourceService } from "./source.service.ts";

const sourceService = container.get(SourceService);

export const sourceController = new Elysia({ name: "sources.controller" })
  .use(requireProject)
  .get("/projects/:projectId/sources", async ({ project }) => sourceService.list(project.id))
  .post("/projects/:projectId/sources", async ({ project, body }) => {
    const result = await sourceService.create(project.id, body);
    return result.unchanged ? result : status(201, result);
  }, { body: DocumentInputDto })
  .get("/projects/:projectId/sources/:sourceId", async ({ project, params }) =>
    sourceService.get(project.id, params.sourceId), { params: SourceParamsDto })
  .put("/projects/:projectId/sources/:sourceId", async ({ project, params, body }) =>
    sourceService.replace(project.id, params.sourceId, body), { params: SourceParamsDto, body: DocumentInputDto })
  .delete("/projects/:projectId/sources", async ({ project, body }) => {
    await sourceService.archive(project.id, body.ids);
    return status(204);
  }, { body: ArchiveSourcesDto })
  .delete("/projects/:projectId/sources/:sourceId", async ({ project, params }) => {
    await sourceService.archive(project.id, [params.sourceId]);
    return status(204);
  }, { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions", async ({ project, params }) =>
    sourceService.listVersions(project.id, params.sourceId), { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions/:number", async ({ project, params }) =>
    sourceService.get(project.id, params.sourceId, params.number), { params: SourceVersionParamsDto });

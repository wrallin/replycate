import { Elysia, status } from "elysia";
import { DocumentInputDto } from "../../http/document.dto.ts";
import { readDocument } from "../../http/document.ts";
import { requireProject } from "../projects/project.middleware.ts";
import { ArchiveSourcesDto, SourceParamsDto, SourceVersionParamsDto } from "./source.dto.ts";
import { sourceService } from "./source.service.ts";

export const sourceController = new Elysia({ name: "sources.controller" })
  .use(requireProject)
  .get("/projects/:projectId/sources", async ({ params }) => sourceService.list(params.projectId))
  .post("/projects/:projectId/sources", async ({ params, body }) => {
    const document = await readDocument(body);
    const result = await sourceService.saveDocument(params.projectId, document);
    return result.unchanged ? result : status(201, result);
  }, { body: DocumentInputDto })
  .get("/projects/:projectId/sources/:sourceId", async ({ params }) =>
    sourceService.get(params.projectId, params.sourceId), { params: SourceParamsDto })
  .put("/projects/:projectId/sources/:sourceId", async ({ params, body }) => {
    const document = await readDocument(body);
    const keepSourceTitle = "file" in body && body.path === undefined;
    return sourceService.saveDocument(params.projectId, document, params.sourceId, keepSourceTitle);
  }, { params: SourceParamsDto, body: DocumentInputDto })
  .delete("/projects/:projectId/sources", async ({ params, body }) => {
    await sourceService.archive(params.projectId, body.ids);
    return status(204);
  }, { body: ArchiveSourcesDto })
  .delete("/projects/:projectId/sources/:sourceId", async ({ params }) => {
    await sourceService.archive(params.projectId, [params.sourceId]);
    return status(204);
  }, { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions", async ({ params }) =>
    sourceService.listVersions(params.projectId, params.sourceId), { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions/:number", async ({ params }) =>
    sourceService.get(params.projectId, params.sourceId, params.number), { params: SourceVersionParamsDto });

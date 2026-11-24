import { Elysia, status } from "elysia";
import { DocumentInputDto } from "../../http/document.dto.ts";
import { readDocument } from "../../http/document.ts";
import { ProjectParamsDto } from "../projects/project.dto.ts";
import { SourceParamsDto, SourceVersionParamsDto } from "./source.dto.ts";
import { sourceModule } from "./source.module.ts";

export const sourceController = new Elysia({ name: "sources.controller" })
  .use(sourceModule)
  .get("/projects/:projectId/sources", ({ sourceService, params }) => sourceService.list(params.projectId), {
    params: ProjectParamsDto,
  })
  .post("/projects/:projectId/sources", async ({ sourceService, params, body }) => {
    const document = await readDocument(body);
    const result = await sourceService.publish(params.projectId, document);
    return result.unchanged ? result : status(201, result);
  }, { params: ProjectParamsDto, body: DocumentInputDto })
  .get("/projects/:projectId/sources/:sourceId", ({ sourceService, params }) =>
    sourceService.get(params.projectId, params.sourceId), { params: SourceParamsDto })
  .put("/projects/:projectId/sources/:sourceId", async ({ sourceService, params, body }) => {
    const document = await readDocument(body);
    return sourceService.publish(params.projectId, document, params.sourceId);
  }, { params: SourceParamsDto, body: DocumentInputDto })
  .delete("/projects/:projectId/sources/:sourceId", async ({ sourceService, params }) => {
    await sourceService.archive(params.projectId, params.sourceId);
    return status(204);
  }, { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions", ({ sourceService, params }) =>
    sourceService.listVersions(params.projectId, params.sourceId), { params: SourceParamsDto })
  .get("/projects/:projectId/sources/:sourceId/versions/:number", ({ sourceService, params }) =>
    sourceService.get(params.projectId, params.sourceId, params.number), { params: SourceVersionParamsDto });

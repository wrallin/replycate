import { Elysia, status } from "elysia";
import { FileUploadDto } from "../../http/document.dto.ts";
import { DataSearchQueryDto } from "../search/search.dto.ts";
import { AnswerHistoryDto, AnswerQueryDto, DataParamsDto, WriteDataDto } from "./data.dto.ts";
import { dataModule } from "./data.module.ts";
import { readUpload } from "../../http/document.ts";

export const dataController = new Elysia({ name: "data.controller" })
  .use(dataModule)
  .get("/data", ({ dataService }) => dataService.list())
  .get("/data/sections", async ({ dataService }) => await dataService.listSections())
  .post("/data", async ({ dataService, body }) => status(201, await dataService.create(body)), { body: WriteDataDto })
  .post("/data/import", async ({ dataService, body }) => {
    const document = await readUpload(body, true);
    const result = await dataService.importStandalone(document);
    return result.skipped ? result : status(201, result);
  }, { body: FileUploadDto })
  .get("/data/search", ({ dataService, query }) => dataService.search(query.query, query.limit), { query: DataSearchQueryDto })
  .get("/data/answer", ({ dataService, query }) => dataService.answer(query.question), { query: AnswerQueryDto })
  .post("/data/answer", ({ dataService, body }) => dataService.answerWithHistory(body), { body: AnswerHistoryDto })
  .get("/data/:id", ({ dataService, params }) => dataService.get(params.id), { params: DataParamsDto })
  .put("/data/:id", ({ dataService, params, body }) => dataService.replace(params.id, body), {
    params: DataParamsDto, body: WriteDataDto,
  })
  .delete("/data/:id", ({ dataService, params }) => dataService.delete(params.id), { params: DataParamsDto });

import { t } from "elysia";
import { id } from "../../../http/schemas.ts";
import { ProjectParamsDto } from "../project.dto.ts";

export const AutotestParamsDto = t.Object({
  ...ProjectParamsDto.properties,
  autotestId: t.String({ format: "uuid" }),
});
const question = t.String({ pattern: "\\S", maxLength: 2000 });
const fileCount = { minItems: 1, maxItems: 5, uniqueItems: true };
export const AutotestDto = t.Union([
  t.Object({ question, requiredFiles: t.Array(t.String({ minLength: 1, maxLength: 4096, pattern: "^[^\\x00]+$" }), fileCount) }),
  t.Object({ question, sourceIds: t.Array(id, fileCount) }),
]);
export type AutotestDto = typeof AutotestDto.static;

import { t } from "elysia";
import { ProjectParamsDto } from "../project.dto.ts";

export const AutotestParamsDto = t.Object({
  ...ProjectParamsDto.properties,
  autotestId: t.String({ format: "uuid" }),
});

const nonBlankText = "^(?=[\\s\\S]*\\S)[^\\u0000]+$";
export const AutotestDto = t.Object({
  question: t.String({ pattern: nonBlankText, maxLength: 2000 }),
  expectedWords: t.Array(t.String({ pattern: nonBlankText, maxLength: 200 }), { minItems: 1, maxItems: 20 }),
});
export type AutotestDto = typeof AutotestDto.static;

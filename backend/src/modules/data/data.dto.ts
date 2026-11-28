import { t } from "elysia";

export const DataParamsDto = t.Object({ id: t.Integer({ minimum: -2147483648, maximum: 2147483647 }) });
const vector = t.Array(t.Number());
export const WriteDataDto = t.Object({
  page: t.String(),
  title: t.String(),
  context: t.String(),
  page_vector: vector,
  title_vector: vector,
  context_vector: vector,
});
export type WriteDataDto = typeof WriteDataDto.static;

export const AnswerQueryDto = t.Object({ question: t.String() });
export const AnswerHistoryDto = t.Array(t.String(), { minItems: 1 });

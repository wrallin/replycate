import { t } from "elysia";

export const id = t.Integer({ minimum: 1, maximum: 2147483647 });
export const nonBlank = t.String({ pattern: "\\S" });

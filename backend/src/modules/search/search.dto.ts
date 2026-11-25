import { t } from "elysia";
import { nonBlank } from "../../http/schemas.ts";

export const SearchQueryDto = t.Object({
  query: nonBlank,
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 100 })),
});

export const DataSearchQueryDto = t.Object({
  query: t.String(),
  limit: t.Optional(t.Integer({ minimum: 0 })),
});

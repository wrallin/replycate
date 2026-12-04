import { t } from "elysia";
import { maxDocumentUploadBytes, maxUploadBytes } from "./upload-policy.ts";

export const DocumentInputDto = t.Union([
  t.Object({
    file: t.File({ maxSize: maxDocumentUploadBytes }),
    path: t.Optional(t.String()),
  }),
  t.Object({
    title: t.String({ minLength: 1, maxLength: 255 }),
    text: t.String({ minLength: 1, maxLength: maxUploadBytes }),
  }),
]);

export type DocumentInputDto = typeof DocumentInputDto.static;

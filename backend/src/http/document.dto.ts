import { t } from "elysia";
import { maxUploadBytes } from "./upload-policy.ts";

export const FileUploadDto = t.Object({ file: t.File({ maxSize: maxUploadBytes }), path: t.Optional(t.String()) });
export const DocumentInputDto = t.Union([
  FileUploadDto,
  t.Object({
    title: t.String({ minLength: 1, maxLength: 255 }),
    text: t.String({ minLength: 1, maxLength: maxUploadBytes }),
  }),
]);

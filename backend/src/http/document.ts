import { parseDocument } from "../modules/data/document.ts";
import type { DocumentInputDto, FileUploadDto } from "./document.dto.ts";
import { decodeUploadText } from "./upload-policy.ts";

export async function readUpload({ file, path }: typeof FileUploadDto.static, courseMarkdown = false) {
  const text = decodeUploadText(await file.arrayBuffer());
  return parseDocument(file.name, text, { file: true, path, courseMarkdown });
}

export async function readDocument(body: typeof DocumentInputDto.static) {
  if ("file" in body) return readUpload(body);
  return parseDocument(body.title, body.text);
}

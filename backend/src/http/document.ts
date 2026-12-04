import { status } from "elysia";
import { parseDocument } from "../modules/sources/document.ts";
import { extractDocumentText } from "./document-text.ts";
import type { DocumentInputDto } from "./document.dto.ts";
import { documentUploadFormat, uploadPathIssue, uploadSizeIssue } from "./upload-policy.ts";

function decodeUploadText(buffer: ArrayBuffer, preserveBom = false): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: preserveBom }).decode(buffer);
  } catch {
    throw status(400, { error: "Use a UTF-8 text file." });
  }
  if (/[\x00-\x08\x0e-\x1f\x7f]/.test(text)) throw status(400, { error: "This file contains binary data. Choose a text file." });
  if (!text.trim()) throw status(400, { error: "This file is empty. Choose a file with text." });
  return text;
}

export async function readDocument(body: typeof DocumentInputDto.static) {
  if (!("file" in body)) return parseDocument(body.title, body.text);

  const { file, path } = body;
  const issue = uploadPathIssue(path ?? file.name) ?? uploadSizeIssue(file.name, file.size);
  if (issue) throw status(400, { error: issue });

  const bytes = await file.arrayBuffer();
  const format = documentUploadFormat(file.name);
  const text = format
    ? await extractDocumentText(bytes, format)
    : decodeUploadText(bytes, file.name.toLowerCase().endsWith(".md"));

  return parseDocument(file.name, text, { file: true, path });
}

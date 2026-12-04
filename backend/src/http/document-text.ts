import { getDocument, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";
import { fromBufferPromise } from "yauzl";
import { status } from "elysia";
import { fileURLToPath } from "node:url";
import { finished } from "node:stream/promises";
import { maxUploadBytes } from "./upload-policy.ts";

const pdfAssets = import.meta.resolve("pdfjs-dist/package.json");
const maxPdfPages = 200;
const maxDocxExpandedBytes = 32 * maxUploadBytes;

class DocumentReadError extends Error {}

async function readPdf(bytes: ArrayBuffer) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: fileURLToPath(new URL("cmaps/", pdfAssets)),
    standardFontDataUrl: fileURLToPath(new URL("standard_fonts/", pdfAssets)),
    useWasm: false,
    stopAtErrors: true,
  });

  try {
    const pdf = await task.promise;
    if (pdf.numPages > maxPdfPages) throw new DocumentReadError(`Choose a PDF with up to ${maxPdfPages} pages.`);

    let text = "";
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const reader = page.streamTextContent().getReader();
      try {
        let next = await reader.read();
        while (!next.done) {
          for (const item of next.value.items) {
            if (!("str" in item)) continue;
            text += item.str + (item.hasEOL ? "\n" : "");
            if (text.length > maxUploadBytes) throw new DocumentReadError("Split this document into smaller files.");
          }
          next = await reader.read();
        }
      } finally {
        await reader.cancel();
        page.cleanup();
      }
      text += "\n\n";
    }
    return text;
  } catch (error) {
    if (error instanceof PasswordException) throw new DocumentReadError("Remove the PDF password before uploading it.");
    throw error;
  } finally {
    await task.destroy();
  }
}

async function readDocx(bytes: ArrayBuffer) {
  const buffer = Buffer.from(bytes);
  const zip = await fromBufferPromise(buffer);
  let total = 0;
  try {
    for await (const entry of zip.eachEntry()) {
      total += entry.uncompressedSize;
      if (total > maxDocxExpandedBytes) throw new DocumentReadError("Split this document into smaller files.");
      if (entry.fileName.endsWith("/")) continue;
      const stream = await zip.openReadStreamPromise(entry);
      const drained = finished(stream, { cleanup: true });
      stream.resume();
      await drained;
    }
  } finally {
    zip.close();
  }

  const { value } = await mammoth.extractRawText({ buffer });
  return value;
}

export async function extractDocumentText(bytes: ArrayBuffer, format: "pdf" | "docx") {
  let text: string;
  try {
    text = (format === "pdf" ? await readPdf(bytes) : await readDocx(bytes)).trim();
  } catch (error) {
    const message = error instanceof DocumentReadError ? error.message : `Couldn’t read this ${format.toUpperCase()} file.`;
    throw status(422, { error: message });
  }

  if (!text) {
    const message = format === "pdf" ? "This PDF has no selectable text." : "This DOCX has no text.";
    throw status(422, { error: message });
  }
  if (text.length > maxUploadBytes) throw status(422, { error: "Split this document into smaller files." });
  return text;
}

import { posix } from "node:path";
import { uploadPathIssue } from "../../http/upload-policy.ts";
import { status } from "elysia";

export type Section = { title: string; context: string };

const maxSourceChunk = 2000;

function chunkText(text: string, heading: string) {
  const sections: Section[] = [];
  const needsLineNumbers = text.length > maxSourceChunk;
  let firstLine = 1;
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + maxSourceChunk, text.length);
    if (end < text.length) {
      const newline = text.slice(start, end).lastIndexOf("\n");
      if (newline >= 0) {
        end = start + newline + 1;
      } else if (/[\uD800-\uDBFF]/.test(text[end - 1])) {
        end--;
      }
    }
    const context = text.slice(start, end);
    const newlines = context.split("\n").length - 1;
    if (context.trim()) {
      const lastLine = firstLine + newlines - (context.endsWith("\n") ? 1 : 0);
      const title = needsLineNumbers ? `${heading} · lines ${firstLine}–${lastLine}` : heading;
      sections.push({ title, context });
    }
    start = end;
    firstLine += newlines;
  }
  return sections;
}

function markdownSections(text: string, page: string) {
  const sections: Section[] = [];
  let heading = page;
  let body: string[] = [];
  let fence = "";

  function finishSection() {
    const context = body.join("\n").trim();
    if (context) sections.push(...chunkText(context, heading));
    body = [];
  }

  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  for (const line of lines) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) {
        fence = marker[1];
      } else if (marker[1].startsWith(fence) && !marker[2].trim()) {
        fence = "";
      }
      body.push(line);
      continue;
    }

    if (!fence) {
      const headingMatch = /^ {0,3}#{1,6}[ \t]+(.+?)\s*$/.exec(line);
      if (headingMatch) {
        finishSection();
        heading = headingMatch[1].replace(/[ \t]+#+$/, "").trim();
        continue;
      }
    }
    body.push(line);
  }

  finishSection();
  return sections.length ? sections : chunkText(text.trim(), page);
}

export type ParsedDocument = {
  title: string;
  page: string;
  text: string;
  sections: Section[];
  importedByPath?: boolean;
};

type ParseOptions = { file?: boolean; path?: string };

export function parseDocument(title: string, text: string, options: ParseOptions = {}): ParsedDocument {
  const { file, path } = options;
  let name = title.trim();
  if (file) {
    name = path ?? title;
    const issue = uploadPathIssue(name);
    if (issue) throw status(400, { error: issue });
    if (posix.basename(name) !== title) throw status(400, { error: "The file name must match the last part of its path." });
  } else if (!name || name.length > 255 || name.includes("\0")) {
    throw status(400, { error: "Enter a source name between 1 and 255 characters." });
  }
  if (text.includes("\0")) throw status(400, { error: "Use a UTF-8 text document." });
  const { ext, name: stem } = posix.parse(name);
  const extension = ext.toLowerCase();
  const isMarkdown = extension === ".md";
  const isStandaloneTextFile = !path && extension === ".txt";
  const page = isMarkdown || isStandaloneTextFile ? stem : name;
  const useMarkdownHeadings = isMarkdown || !file;
  const sections = useMarkdownHeadings ? markdownSections(text, page) : chunkText(text, page);
  if (!sections.length) throw status(400, { error: "Add some text before saving this source." });
  return { title: name, page, text, sections, importedByPath: Boolean(path) };
}

import { posix } from "node:path";
import { uploadPathIssue } from "../../http/upload-policy.ts";
import { InvalidInput } from "../../errors.ts";

export type Section = { title: string; context: string };

export function parseMarkdownSections(text: string): Section[] {
  const sections: Section[] = [];
  for (const part of text.replace(/\r\n?/g, "\n").split("\n#")) {
    const section = part.trim().replace(/^#+/, "").trim();
    const newline = section.indexOf("\n");
    if (newline !== -1) {
      sections.push({ title: section.slice(0, newline).trim(), context: section.slice(newline + 1).trim() });
    }
  }
  return sections;
}

function sectionsOf(markdown: string, page: string) {
  const sections: Section[] = [];
  let title = page;
  let lines: string[] = [];
  let fence = "";

  function finishSection() {
    const context = lines.join("\n").trim();
    if (context) sections.push({ title, context });
    lines = [];
  }

  for (const line of markdown.split(/\r?\n/)) {
    const heading = !fence && /^ {0,3}#{1,6}[ \t]+(.+?)\s*$/.exec(line);
    if (heading) {
      finishSection();
      title = heading[1].replace(/[ \t]+#+$/, "").trim();
      continue;
    }
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker && !fence) fence = marker[1];
    else if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = "";
    lines.push(line);
  }
  finishSection();
  return sections;
}

const maxSourceChunk = 2000;

function chunkText(text: string, heading: string, lineNumbers = true) {
  const sections: Section[] = [];
  let firstLine = 1;
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + maxSourceChunk, text.length);
    if (end < text.length) {
      const newline = text.slice(start, end).lastIndexOf("\n");
      if (newline >= 0) end = start + newline + 1;
      else if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    }
    const context = text.slice(start, end);
    const newlines = context.split("\n").length - 1;
    const lastLine = firstLine + newlines - Number(context.endsWith("\n"));
    if (context.trim()) {
      const title = lineNumbers && text.length > maxSourceChunk ? `${heading} · строки ${firstLine}–${lastLine}` : heading;
      sections.push({ title, context });
    }
    start = end;
    firstLine += newlines;
  }
  return sections;
}

export type ParsedDocument = {
  title: string;
  page: string;
  text: string;
  sections: Section[];
  importedByPath?: boolean;
};

type ParseOptions = { file?: boolean; path?: string; courseMarkdown?: boolean };

export function parseDocument(title: string, text: string, options: ParseOptions = {}): ParsedDocument {
  const { file, path, courseMarkdown } = options;
  const name = file ? path ?? title : title.trim();
  if (file) {
    const issue = uploadPathIssue(name);
    if (issue) throw new InvalidInput(issue);
    if (posix.basename(name) !== title) throw new InvalidInput("Имя файла должно совпадать с последней частью пути.");
  } else if (!name || name.length > 255 || name.includes("\0")) {
    throw new InvalidInput("Укажите название источника длиной до 255 символов.");
  }
  if (text.includes("\0")) throw new InvalidInput("Нужен текстовый документ UTF-8.");
  const { ext, name: stem } = posix.parse(name);
  const extension = ext.toLowerCase();
  const legacyFormat = extension === ".md" || extension === ".txt";
  const page = !path && legacyFormat ? stem : name;
  let sections: Section[];
  if (file && (!legacyFormat || (path && extension === ".txt"))) {
    sections = chunkText(text, page);
  } else if (extension === ".txt") {
    sections = text.trim() ? [{ title: page, context: text.trim() }] : [];
  } else {
    sections = courseMarkdown && !path ? parseMarkdownSections(text) : sectionsOf(text, page);
    if (path) sections = sections.flatMap(section =>
      section.context.length > maxSourceChunk ? chunkText(section.context, section.title, false) : [section]);
  }
  if (!sections.length) throw new InvalidInput("В документе нет текста для импорта.");
  return { title: name, page, text, sections, ...(path ? { importedByPath: true } : {}) };
}

export function parseDataFile(filename: string, text: string, path?: string) {
  return parseDocument(filename, text, { file: true, path, courseMarkdown: true });
}

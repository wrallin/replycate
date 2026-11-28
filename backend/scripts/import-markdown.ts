import { readFile, readdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { db } from "../src/infra/db.ts";
import { parseDataFile, parseMarkdownSections } from "../src/modules/data/document.ts";
import { dataService } from "../src/modules/data/data.module.ts";

async function importDirectory(directory: string) {
  let inserted = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const page = entry.name.slice(0, -3);
    const sections = parseMarkdownSections(await readFile(join(directory, entry.name), "utf8"));
    if (sections.length) {
      inserted += await db.orm.public.Data.createAndCount(sections.map((section) => ({ page, ...section })));
    }
  }
  console.log(`Записано разделов: ${inserted}. Для эмбеддингов запустите pnpm embed:missing.`);
}

async function importFile(file: string) {
  const document = parseDataFile(basename(file), await readFile(file, "utf8"));
  const { page, inserted, skipped } = await dataService.importStandalone(document);
  console.log(skipped ? `Страница «${page}» уже есть в data. Импорт пропущен.` : `«${page}»: записано разделов — ${inserted}.`);
}

try {
  const path = process.argv[2];
  if (!path) throw new Error("Использование: pnpm import:md <папка или файл>");
  if ((await stat(path)).isDirectory()) await importDirectory(path);
  else await importFile(path);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.close();
}

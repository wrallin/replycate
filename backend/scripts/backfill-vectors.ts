import { pool } from "../src/infra/db.ts";
import { embedSections } from "../src/modules/data/sections.ts";

type PendingRow = { id: number; revision: string; page: string | null; title: string | null; context: string | null };

try {
  const { rows } = await pool.query<PendingRow>(`
    SELECT id, xmin::text AS revision, page, title, context FROM data
    WHERE (page_vector IS NULL OR title_vector IS NULL OR context_vector IS NULL)
      AND NOT EXISTS (SELECT 1 FROM "SourceSection" WHERE id = data.id)
    ORDER BY id
  `);
  let updated = 0;
  for (const { id, revision, page, title, context } of rows) {
    if (page === null || title === null || context === null) {
      console.warn(`Запись ${id} пропущена: отсутствует page, title или context.`);
      continue;
    }
    const [row] = await embedSections(page, [{ title, context }]);
    // xmin changes when the row is edited while Ollama is generating its vectors.
    const result = await pool.query(`
      UPDATE data SET page_vector = $3::vector, title_vector = $4::vector, context_vector = $5::vector
      WHERE id = $1 AND xmin::text = $2
        AND NOT EXISTS (SELECT 1 FROM "SourceSection" WHERE id = data.id)
    `, [id, revision, JSON.stringify(row.page_vector), JSON.stringify(row.title_vector), JSON.stringify(row.context_vector)]);
    updated += result.rowCount ?? 0;
  }
  console.log(`Обновлено записей: ${updated} из ${rows.length}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}

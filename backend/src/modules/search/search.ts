import { pool } from "../../infra/db.ts";
import { calcEmbed } from "../../infra/ollama.ts";

type SearchHit = {
  id: number;
  sourceId: number | null;
  version: number | null;
  page: string | null;
  title: string | null;
  context: string;
  distance: number;
};

export async function search(query: string, scope: number | "data", limit = 5): Promise<SearchHit[]> {
  const vector = await calcEmbed(query);
  const result = await pool.query<SearchHit>(`
    SELECT d.id, d.page, d.title, d.context, s.id AS "sourceId", v.number AS version,
           d.context_vector <=> $1::vector AS distance
    FROM data AS d
    LEFT JOIN "SourceSection" AS section ON section.id = d.id
    LEFT JOIN "SourceVersion" AS v ON v.id = section."versionId"
    LEFT JOIN "Source" AS s ON s.id = v."sourceId"
    WHERE d.context IS NOT NULL AND (d.context_vector <=> $1::vector) < 0.5
      AND (
        ($2::int IS NULL AND section.id IS NULL)
        OR (s."projectId" = $2 AND s."archivedAt" IS NULL AND NOT EXISTS (
          SELECT 1 FROM "SourceVersion" AS newer
          WHERE newer."sourceId" = s.id AND newer.number > v.number
        ))
      )
    ORDER BY distance, d.id
    LIMIT $3
  `, [JSON.stringify(vector), scope === "data" ? null : scope, limit]);
  return result.rows;
}

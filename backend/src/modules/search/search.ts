import { pool } from "../../infra/db.ts";
import { AIError, calcEmbed } from "../../infra/ai.ts";
import type { BotConfig } from "../projects/deployment.ts";

export type SearchHit = {
  id: number;
  sourceId: number;
  version: number;
  page: string | null;
  title: string | null;
  context: string;
  distance: number;
};

export async function search(query: string, projectId: number, materials: BotConfig["materials"], limit = 5): Promise<SearchHit[]> {
  if (!materials.length) return [];
  let vector: number[] | null = null;
  try {
    vector = await calcEmbed(query);
  } catch (error) {
    if (!(error instanceof AIError)) throw error;
    console.warn("Searching materials by keyword.", error.message);
  }
  const vectorInput = vector === null ? null : JSON.stringify(vector);
  const versionIds = materials.map(material => material.versionId);
  const result = await pool.query<SearchHit>(`
    WITH question AS (
      SELECT tsvector_to_array(to_tsvector('english', $3)) AS terms
    ), matching_versions AS (
      SELECT data.id, data.page, data.title, data.context, source.id AS "sourceId",
             version.number AS version, data.context_vector <=> $1::vector AS vector_distance,
             CASE WHEN $1::vector IS NULL OR data.context_vector IS NULL THEN
               tsvector_to_array(to_tsvector('english', concat_ws(' ', data.page, data.title, data.context)))
             END AS terms
      FROM "Source" AS source
      JOIN "SourceVersion" AS version ON version."sourceId" = source.id
      JOIN data ON data."versionId" = version.id
      WHERE source."projectId" = $2 AND version.id = ANY($5::int[])
        AND data.context IS NOT NULL
    ), ranked AS (
      SELECT section.*,
             CASE WHEN section.terms IS NOT NULL THEN
               (SELECT count(*) FROM unnest(question.terms) AS term WHERE term = ANY(section.terms))::float8
                 / nullif(cardinality(question.terms), 0)
             END AS keyword_coverage
      FROM matching_versions AS section CROSS JOIN question
    )
    SELECT id, page, title, context, "sourceId", version,
           coalesce(vector_distance, 1 - keyword_coverage) AS distance
    FROM ranked
    WHERE vector_distance < 0.5 OR keyword_coverage >= 0.4
    ORDER BY distance, id
    LIMIT $4
  `, [vectorInput, projectId, query, limit, versionIds]);
  return result.rows;
}

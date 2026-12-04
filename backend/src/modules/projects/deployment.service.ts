import { createHash } from "node:crypto";
import { status } from "elysia";
import type { SqlClient } from "../../infra/db.ts";

type Material = { sourceId: number; versionId: number; number: number; title: string };
export type BotConfig = { systemPrompt: string; materials: Material[] };

type MaterialChange = {
  sourceId: number;
  title: string;
  kind: "added" | "updated" | "removed";
  from: number | null;
  to: number | null;
};

function compareMaterials(live: Material[], staged: Material[]) {
  const removedMaterials = new Map<number, Material>();
  for (const material of live) {
    removedMaterials.set(material.sourceId, material);
  }

  const changes: MaterialChange[] = [];
  for (const material of staged) {
    const deployed = removedMaterials.get(material.sourceId);
    removedMaterials.delete(material.sourceId);
    if (deployed?.versionId === material.versionId && deployed.title === material.title) continue;

    changes.push({
      sourceId: material.sourceId,
      title: material.title,
      kind: deployed ? "updated" : "added",
      from: deployed?.number ?? null,
      to: material.number,
    });
  }
  for (const material of removedMaterials.values()) {
    changes.push({
      sourceId: material.sourceId,
      title: material.title,
      kind: "removed",
      from: material.number,
      to: null,
    });
  }
  return changes;
}

type DeploymentRow = {
  systemPrompt: string;
  draftSystemPrompt: string | null;
  deployedMaterials: Material[];
  stagedMaterials: Material[];
};

export class DeploymentService {
  private readonly sql: SqlClient;

  constructor(sql: SqlClient) {
    this.sql = sql;
  }

  async readLiveConfig(projectId: number): Promise<BotConfig> {
    const { rows } = await this.sql.query<BotConfig>(`
      SELECT "systemPrompt", "deployedMaterials" AS materials FROM "Project" WHERE id = $1
    `, [projectId]);
    if (!rows[0]) throw status(404, { error: "Project not found." });
    return rows[0];
  }

  async readDeployment(projectId: number, ownerId?: number) {
    const { rows } = await this.sql.query<DeploymentRow>(`
      WITH latest AS (
        SELECT DISTINCT ON (source.id) source.id AS "sourceId", source.title, version.id AS "versionId", version.number
        FROM "Source" AS source JOIN "SourceVersion" AS version ON version."sourceId" = source.id
        WHERE source."projectId" = $1 AND source."archivedAt" IS NULL
        ORDER BY source.id, version.number DESC
      )
      SELECT "systemPrompt", "draftSystemPrompt", "deployedMaterials",
        (SELECT coalesce(json_agg(latest ORDER BY "sourceId"), '[]'::json) FROM latest) AS "stagedMaterials"
      FROM "Project" WHERE id = $1 AND ($2::int IS NULL OR "ownerId" = $2)
    `, [projectId, ownerId ?? null]);
    const row = rows[0];
    if (!row) throw status(404, { error: "Project not found." });

    const live: BotConfig = {
      systemPrompt: row.systemPrompt,
      materials: row.deployedMaterials,
    };
    const staged: BotConfig = {
      systemPrompt: row.draftSystemPrompt ?? row.systemPrompt,
      materials: row.stagedMaterials,
    };
    const instructionsChanged = live.systemPrompt !== staged.systemPrompt;
    const changes = compareMaterials(live.materials, staged.materials);
    const hasChanges = instructionsChanged || changes.length > 0;

    const liveVersions = live.materials.map(material => [material.versionId, material.title]);
    const stagedVersions = staged.materials.map(material => [material.versionId, material.title]);
    const reviewedConfig = [[live.systemPrompt, liveVersions], [staged.systemPrompt, stagedVersions]];
    const revision = createHash("sha256").update(JSON.stringify(reviewedConfig)).digest("hex");
    return { live, staged, revision, instructionsChanged, changes, hasChanges };
  }

  async review(projectId: number, ownerId: number) {
    const { live, staged, revision, changes, instructionsChanged } = await this.readDeployment(projectId, ownerId);
    const instructions = instructionsChanged ? { live: live.systemPrompt, staged: staged.systemPrompt } : null;
    return { revision, changes, instructionsChanged, instructions, deployed: live };
  }

  async publish(projectId: number, ownerId: number, revision: string) {
    const deployment = await this.readDeployment(projectId, ownerId);
    const stale = status(409, { error: "The project changed. Review the latest changes before deploying." });
    if (deployment.revision !== revision) throw stale;
    if (!deployment.hasChanges) return;

    const { live, staged } = deployment;
    const stagedMaterials = JSON.stringify(staged.materials);
    const deployedMaterials = JSON.stringify(live.materials);
    const result = await this.sql.query(`
      UPDATE "Project" SET "systemPrompt" = $3, "draftSystemPrompt" = NULL, "deployedMaterials" = $4::json
      WHERE id = $1 AND "ownerId" = $2 AND "systemPrompt" = $5
        AND coalesce("draftSystemPrompt", "systemPrompt") = $3 AND "deployedMaterials"::jsonb = $6::jsonb
    `, [projectId, ownerId, staged.systemPrompt, stagedMaterials, live.systemPrompt, deployedMaterials]);
    if (!result.rowCount) throw stale;
  }
}

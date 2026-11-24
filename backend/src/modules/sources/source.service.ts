import { createHash } from "node:crypto";
import { Conflict, NotFound } from "../../errors.ts";
import type { Database } from "../../infra/db.ts";
import type { ParsedDocument } from "../data/document.ts";
import type { embedSections } from "../data/sections.ts";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class SourceService {
  private readonly db: Database;
  private readonly embed: typeof embedSections;

  constructor(db: Database, embed: typeof embedSections) {
    this.db = db;
    this.embed = embed;
  }

  private async requireProject(projectId: number, tx?: Transaction) {
    const query = (tx ?? this.db).orm.public.Project.where({ id: projectId }).select("id");
    const project = await (tx ? query.forUpdate() : query).first();
    if (!project) throw new NotFound("Проект не найден.");
  }

  async list(projectId: number) {
    await this.requireProject(projectId);
    return this.db.orm.public.Source.where({ projectId, archivedAt: null })
      .orderBy((row) => row.id.asc())
      .include("versions", (versions) => versions.select("id", "number", "createdAt")
        .orderBy((v) => v.number.desc()).limit(1))
      .all();
  }

  async get(projectId: number, sourceId: number, number?: number) {
    // Archived documents still resolve historical citations.
    const source = await this.db.orm.public.Source.first({ id: sourceId, projectId, ...(number ? {} : { archivedAt: null }) });
    if (!source) throw new NotFound("Источник не найден.");
    const version = await this.db.orm.public.SourceVersion.where({ sourceId, ...(number ? { number } : {}) })
      .orderBy((v) => v.number.desc()).select("id", "number", "text", "createdAt")
      .include("sections", (sections) => sections.orderBy((s) => s.position.asc()).select("id", "position")
        .include("section", (row) => row.select("page", "title", "context"))).first();
    if (!version) throw new NotFound("Версия не найдена.");
    return { ...source, version };
  }

  async listVersions(projectId: number, sourceId: number) {
    const source = await this.db.orm.public.Source.where({ id: sourceId, projectId })
      .select("id").include("versions", (versions) =>
        versions.select("id", "number", "createdAt").orderBy((v) => v.number.desc())).first();
    if (!source) throw new NotFound("Источник не найден.");
    return source.versions;
  }

  async publish(projectId: number, doc: ParsedDocument, sourceId?: number) {
    const hash = createHash("sha256").update(doc.text).digest("hex");

    async function current(client: Transaction | Database) {
      const source = await client.orm.public.Source
        .where({ projectId, archivedAt: null, ...(sourceId ? { id: sourceId } : { title: doc.title }) })
        .select("id", "title")
        .include("versions", (versions) => versions.select("id", "number", "hash").orderBy((v) => v.number.desc()).limit(1))
        .first();
      if (!source && sourceId) throw new NotFound("Источник не найден.");
      const version = source?.versions[0];
      const unchanged = source && version && version.hash === hash && source.title === doc.title
        ? { id: source.id, version: version.number, versionId: version.id, unchanged: true }
        : undefined;
      if (!sourceId && !doc.importedByPath && source && !unchanged) {
        throw new Conflict("Источник с таким названием уже существует. Используйте PUT для замены.");
      }
      return { source, version, unchanged };
    }

    await this.requireProject(projectId);
    const initial = await current(this.db);
    if (initial.unchanged) return initial.unchanged;
    const rows = await this.embed(doc.page, doc.sections);
    return this.db.transaction(async (tx) => {
      // Serialize version numbering, title changes and archives within the project.
      await this.requireProject(projectId, tx);
      const { source, version, unchanged } = await current(tx);
      if (unchanged) return unchanged;
      if (source && source.title !== doc.title) {
        const occupied = await tx.orm.public.Source.first({ projectId, archivedAt: null, title: doc.title });
        if (occupied) throw new Conflict("Источник с таким названием уже существует.");
        await tx.orm.public.Source.where({ id: source.id }).update({ title: doc.title });
      }
      const document = source ?? await tx.orm.public.Source.create({ projectId, title: doc.title });
      const next = await tx.orm.public.SourceVersion.create({
        sourceId: document.id, number: (version?.number ?? 0) + 1, text: doc.text, hash,
      });
      for (const [position, row] of rows.entries()) {
        const section = await tx.orm.public.Data.create(row);
        await tx.orm.public.SourceSection.create({ id: section.id, versionId: next.id, position });
      }
      return { id: document.id, versionId: next.id, version: next.number, unchanged: false };
    });
  }

  async archive(projectId: number, sourceId: number) {
    await this.db.transaction(async (tx) => {
      await this.requireProject(projectId, tx);
      const source = await tx.orm.public.Source.first({ id: sourceId, projectId });
      if (!source) throw new NotFound("Источник не найден.");
      if (!source.archivedAt) await tx.orm.public.Source.where({ id: sourceId }).update({ archivedAt: new Date() });
    });
  }
}

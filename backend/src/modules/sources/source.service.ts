import { createHash } from "node:crypto";
import type { CreateInput } from "@prisma/orm-postgres/orm-client";
import { status } from "elysia";
import type { Contract } from "../../../prisma/contract.d.ts";
import type { DocumentInputDto } from "../../http/document.dto.ts";
import { readDocument } from "../../http/document.ts";
import { AIError, type AiService } from "../../infra/ai.ts";
import type { Database } from "../../infra/db.ts";
import type { ParsedDocument, Section } from "./document.ts";

type VersionContent = { number: number; hash: string; text: string };
type IndexedSection = Section & { page: string; context_vector: number[] | null };

export class SourceService {
  private readonly db: Database;
  private readonly ai: AiService;

  constructor(db: Database, ai: AiService) {
    this.db = db;
    this.ai = ai;
  }

  async list(projectId: number) {
    return this.db.orm.public.Source
      .where({ projectId, archivedAt: null })
      .orderBy(source => source.id.asc())
      .include("versions", versions => versions
        .select("id", "number", "createdAt")
        .orderBy(version => version.number.desc())
        .limit(1))
      .all();
  }

  async get(projectId: number, sourceId: number, number?: number) {
    let sources = this.db.orm.public.Source.where({ id: sourceId, projectId });
    if (number === undefined) sources = sources.where({ archivedAt: null });

    const source = await sources
      .include("versions", versions => {
        if (number !== undefined) versions = versions.where({ number });
        return versions
          .select("id", "number", "text", "createdAt")
          .orderBy(version => version.number.desc())
          .limit(1)
          .include("sections", sections => sections
            .select("id", "position", "page", "title", "context")
            .orderBy(section => section.position.asc()));
      })
      .first();

    if (!source) throw status(404, { error: "Source not found." });
    const { versions, ...fields } = source;
    const version = versions[0];
    if (!version) throw status(404, { error: "Source version not found." });

    const sections = version.sections.map(({ id, position, ...section }) => ({ id, position, section }));
    return { ...fields, version: { ...version, sections } };
  }

  async listVersions(projectId: number, sourceId: number) {
    const source = await this.db.orm.public.Source
      .where({ id: sourceId, projectId })
      .select("id")
      .include("versions", versions => versions
        .select("id", "number", "createdAt")
        .orderBy(version => version.number.desc()))
      .first();

    if (!source) throw status(404, { error: "Source not found." });
    return source.versions;
  }

  private findActiveSource(projectId: number, title: string, sourceId?: number) {
    const identity = sourceId === undefined ? { title } : { id: sourceId };

    return this.db.orm.public.Source
      .where({ projectId, archivedAt: null })
      .where(identity)
      .select("id", "title")
      .include("versions", versions => versions
        .select("id", "number", "hash")
        .orderBy(version => version.number.desc())
        .limit(1))
      .first();
  }

  async create(projectId: number, body: DocumentInputDto) {
    return this.saveDocument(projectId, await readDocument(body));
  }

  async replace(projectId: number, sourceId: number, body: DocumentInputDto) {
    const document = await readDocument(body);
    const keepSourceTitle = "file" in body && body.path === undefined;
    return this.saveDocument(projectId, document, sourceId, keepSourceTitle);
  }

  private async saveDocument(projectId: number, document: ParsedDocument, sourceId?: number, keepSourceTitle = false) {
    const hash = createHash("sha256").update(document.text).digest("hex");
    const source = await this.findActiveSource(projectId, document.title, sourceId);

    if (sourceId !== undefined && !source) {
      throw status(404, { error: "Source not found." });
    }

    const title = keepSourceTitle && source ? source.title : document.title;
    const latest = source?.versions[0];

    if (source && latest && source.title === title && latest.hash === hash) {
      return {
        id: source.id,
        version: latest.number,
        versionId: latest.id,
        unchanged: true,
      };
    }

    if (source && sourceId === undefined && !document.importedByPath) {
      throw status(409, {
        error: "A source with this name already exists. Open the existing source to upload a new version.",
      });
    }

    const version = { number: (latest?.number ?? 0) + 1, hash, text: document.text };
    const sections = await this.embedSections(document.page, document.sections);
    return this.saveVersion(projectId, source?.id, title, version, sections);
  }

  private async embedSections(page: string, sections: Section[]) {
    const rows: IndexedSection[] = [];
    let embeddingsAvailable = true;
    for (const { title, context } of sections) {
      let contextVector: number[] | null = null;
      if (embeddingsAvailable) {
        const heading = title === page ? page : `${page}\n${title}`;
        try {
          contextVector = await this.ai.embed(`${heading}\n${context}`);
        } catch (error) {
          if (!(error instanceof AIError)) throw error;
          embeddingsAvailable = false;
          console.warn("Saving source with keyword search.", error.message);
        }
      }
      rows.push({ page, title, context, context_vector: contextVector });
    }
    return rows;
  }

  private async saveVersion(
    projectId: number,
    sourceId: number | undefined,
    title: string,
    version: VersionContent,
    sections: IndexedSection[],
  ) {
    const rows = sections.map((section, position) => ({ ...section, position }));

    const newVersion: Omit<CreateInput<Contract, "SourceVersion">, "sourceId"> = {
      ...version,
      sections: sections => sections.create(rows),
    };

    const data: Pick<CreateInput<Contract, "Source">, "title" | "versions"> = {
      title,
      versions: versions => versions.create(newVersion),
    };
    const sources = this.db.orm.public.Source
      .select("id")
      .include("versions", versions => versions
        .where({ number: version.number })
        .select("id"));

    try {
      let saved;
      if (sourceId === undefined) {
        saved = await sources.create({ projectId, ...data });
      } else {
        saved = await sources.where({ id: sourceId, projectId, archivedAt: null }).update(data);
        if (!saved) throw status(404, { error: "Source not found." });
      }

      const savedVersion = saved.versions[0];

      return {
        id: saved.id,
        version: version.number,
        versionId: savedVersion.id,
        unchanged: false,
      };
    } catch (error) {
      if (!(error instanceof Error) || !("constraint" in error)) {
        throw error;
      }

      const constraint = error.constraint;
      const titleTaken = typeof constraint === "string"
        && constraint.startsWith("active_source_title_");

      if (!titleTaken && constraint !== "SourceVersion_sourceId_number_key") {
        throw error;
      }

      const updated = await this.findActiveSource(projectId, title, sourceId);
      const latest = updated?.versions[0];

      if (updated && latest && updated.title === title && latest.hash === version.hash) {
        return {
          id: updated.id,
          version: latest.number,
          versionId: latest.id,
          unchanged: true,
        };
      }

      if (titleTaken) {
        throw status(409, {
          error: "A source with this name already exists.",
        });
      }

      throw status(409, {
        error: "This source changed during upload. Refresh the list and try again.",
      });
    }
  }

  async archive(projectId: number, sourceIds: number[]) {
    const ids = [...new Set(sourceIds)];
    await this.db.transaction(async tx => {
      const sources = tx.orm.public.Source.where({ projectId }).where(source => source.id.in(ids));
      const updated = await sources.where({ archivedAt: null }).updateAndCount({ archivedAt: new Date() });
      if (updated === ids.length) return;

      const existing = await sources.select("id").all();
      if (existing.length !== ids.length) {
        throw status(404, { error: "Source not found." });
      }
    });
  }
}

import { NotFound } from "../../errors.ts";
import type { Database } from "../../infra/db.ts";
import type { search } from "../search/search.ts";
import type { ProjectNameDto } from "./project.dto.ts";

export class ProjectService {
  private readonly db: Database;
  private readonly searchDocuments: typeof search;

  constructor(db: Database, searchDocuments: typeof search) {
    this.db = db;
    this.searchDocuments = searchDocuments;
  }

  list() {
    return this.db.orm.public.Project.orderBy((project) => project.id.desc()).all();
  }

  create({ name }: ProjectNameDto) {
    return this.db.orm.public.Project.create({ name: name.trim() });
  }

  async get(id: number) {
    const project = await this.db.orm.public.Project.first({ id });
    if (!project) throw new NotFound("Проект не найден.");
    return project;
  }

  async search(id: number, query: string, limit?: number) {
    await this.get(id);
    return this.searchDocuments(query.trim(), id, limit);
  }

  async rename(id: number, { name }: ProjectNameDto) {
    const project = await this.db.orm.public.Project.where({ id }).update({ name: name.trim() });
    if (!project) throw new NotFound("Проект не найден.");
    return project;
  }

  async delete(id: number) {
    await this.db.transaction(async (tx) => {
      const project = tx.orm.public.Project.where({ id });
      const lockedProject = await project.forUpdate().first();
      if (!lockedProject) throw new NotFound("Проект не найден.");

      // Delete project data while its version and section links still exist.
      await tx.execute(tx.raw.sql`
        DELETE FROM "data" AS d
        USING "SourceSection" AS section, "SourceVersion" AS version, "Source" AS source
        WHERE d.id = section.id AND section."versionId" = version.id
          AND version."sourceId" = source.id AND source."projectId" = ${id}
      `.affectedCount().build());
      await project.deleteAll();
    });
  }
}

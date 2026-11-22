import { NotFound } from "../../errors.ts";
import type { Database } from "../../infra/db.ts";
import type { ProjectNameDto } from "./project.dto.ts";

export class ProjectService {
  private readonly db: Database;

  constructor(db: Database) {
    this.db = db;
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

      await project.deleteAll();
    });
  }
}

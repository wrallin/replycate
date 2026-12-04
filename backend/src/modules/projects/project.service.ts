import { status } from "elysia";
import { db, type Database } from "../../infra/db.ts";
import { search } from "../search/search.ts";
import { readDeployment } from "./deployment.ts";
import { formatAutotest } from "./autotests/autotests.service.ts";
import type { ProjectNameDto } from "./project.dto.ts";

const projectFields = ["id", "name", "ownerId", "systemPrompt", "draftSystemPrompt"] as const;

class ProjectService {
  private readonly db: Database;
  private readonly searchDocuments: typeof search;

  constructor(db: Database, searchDocuments: typeof search) {
    this.db = db;
    this.searchDocuments = searchDocuments;
  }

  private projectsWithAutotests(ownerId: number) {
    return this.db.orm.public.Project.where({ ownerId }).select(...projectFields)
      .include("autotests", tests => tests.select("id", "question").orderBy(test => test.position.asc())
        .include("requiredFiles", files => files.select("path").orderBy(file => file.position.asc())));
  }

  async list(ownerId: number) {
    const projects = await this.projectsWithAutotests(ownerId)
      .orderBy(project => project.id.desc())
      .include("sources", sources => sources.where({ archivedAt: null }).count())
      .include("chats", chats => chats.count())
      .all();

    const list = [];
    for (const project of projects) {
      const { sources, chats, autotests, ...fields } = project;
      const testCases = autotests.map(formatAutotest);
      list.push({ ...fields, testCases, materialCount: Number(sources), chatCount: Number(chats) });
    }
    return list;
  }

  async create(ownerId: number, { name }: ProjectNameDto) {
    const project = await this.db.orm.public.Project.select(...projectFields).create({ ownerId, name: name.trim() });
    return { ...project, testCases: null };
  }

  async requireOwnedProject(ownerId: number, id: number) {
    const project = await this.db.orm.public.Project.where({ id, ownerId }).select(...projectFields).first();
    if (!project) throw status(404, { error: "Project not found." });
    return project;
  }

  async get(ownerId: number, id: number) {
    const project = await this.projectsWithAutotests(ownerId).where({ id }).first();
    if (!project) throw status(404, { error: "Project not found." });
    const { autotests, ...fields } = project;
    return { ...fields, testCases: autotests.map(formatAutotest) };
  }

  async search(ownerId: number, id: number, query: string, limit?: number) {
    const { staged } = await readDeployment(id, ownerId);
    return this.searchDocuments(query.trim(), id, staged.materials, limit);
  }

  async rename(ownerId: number, id: number, { name }: ProjectNameDto) {
    const project = await this.projectsWithAutotests(ownerId).where({ id }).update({ name: name.trim() });
    if (!project) throw status(404, { error: "Project not found." });
    const { autotests, ...fields } = project;
    return { ...fields, testCases: autotests.map(formatAutotest) };
  }

  async setSystemPrompt(ownerId: number, id: number, systemPrompt: string) {
    const project = await this.requireOwnedProject(ownerId, id);
    const draft = systemPrompt.trim();
    const updated = await this.db.orm.public.Project
      .where({ id, ownerId, systemPrompt: project.systemPrompt, draftSystemPrompt: project.draftSystemPrompt })
      .updateAndCount({ draftSystemPrompt: draft === project.systemPrompt ? null : draft });
    if (!updated) throw status(409, { error: "Instructions changed. Refresh and try again." });
  }

  async delete(ownerId: number, id: number) {
    const deleted = await this.db.orm.public.Project.where({ id, ownerId }).deleteAndCount();
    if (!deleted) throw status(404, { error: "Project not found." });
  }
}

export const projectService = new ProjectService(db, search);

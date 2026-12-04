import { status } from "elysia";
import type { Database } from "../../infra/db.ts";
import type { SearchService } from "../search/search.service.ts";
import type { DeploymentService } from "./deployment.service.ts";
import type { ProjectNameDto } from "./project.dto.ts";

const projectFields = ["id", "name", "ownerId", "systemPrompt", "draftSystemPrompt"] as const;

export class ProjectService {
  private readonly db: Database;
  private readonly deployment: DeploymentService;
  private readonly searchService: SearchService;

  constructor(db: Database, deployment: DeploymentService, searchService: SearchService) {
    this.db = db;
    this.deployment = deployment;
    this.searchService = searchService;
  }

  private projectsWithAutotests(ownerId: number) {
    return this.db.orm.public.Project.where({ ownerId }).select(...projectFields)
      .include("autotests", tests => tests.select("id", "question", "expectedWords").orderBy(test => test.position.asc()));
  }

  async list(ownerId: number) {
    const projects = await this.projectsWithAutotests(ownerId)
      .orderBy(project => project.id.desc())
      .include("sources", sources => sources.where({ archivedAt: null }).count())
      .include("chats", chats => chats.count())
      .all();

    return projects.map(({ sources, chats, autotests, ...fields }) => ({
      ...fields,
      testCases: autotests,
      materialCount: Number(sources),
      chatCount: Number(chats),
    }));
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
    return { ...fields, testCases: autotests };
  }

  async search(ownerId: number, id: number, query: string, limit?: number) {
    const { staged } = await this.deployment.readDeployment(id, ownerId);
    return this.searchService.findPassages(query.trim(), id, staged.materials, limit);
  }

  async rename(ownerId: number, id: number, { name }: ProjectNameDto) {
    const project = await this.projectsWithAutotests(ownerId).where({ id }).update({ name: name.trim() });
    if (!project) throw status(404, { error: "Project not found." });
    const { autotests, ...fields } = project;
    return { ...fields, testCases: autotests };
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

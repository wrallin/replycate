import { Elysia } from "elysia";
import { db } from "../../infra/db.ts";
import { search } from "../search/search.ts";
import { ProjectService } from "./project.service.ts";

export const projectModule = new Elysia({ name: "projects.service" })
  .decorate("projectService", new ProjectService(db, search));

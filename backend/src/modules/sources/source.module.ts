import { Elysia } from "elysia";
import { db } from "../../infra/db.ts";
import { embedSections } from "../data/sections.ts";
import { SourceService } from "./source.service.ts";

export const sourceModule = new Elysia({ name: "sources.service" })
  .decorate("sourceService", new SourceService(db, embedSections));

import { Elysia } from "elysia";
import { db } from "../../infra/db.ts";
import { answerFromData } from "../search/answer.ts";
import { search } from "../search/search.ts";
import { DataService } from "./data.service.ts";
import { embedSections } from "./sections.ts";

export const dataService = new DataService(db, embedSections, search, answerFromData);
export const dataModule = new Elysia({ name: "data.service" }).decorate("dataService", dataService);

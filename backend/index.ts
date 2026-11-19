import { node } from "@elysia/node";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Elysia, t } from "elysia";
import { databaseUrl } from "./database-url.ts";
import type { Contract } from "./prisma/contract.d.ts";
import contractJson from "./prisma/contract.json" with { type: "json" };

const db = postgres({
  contract: contractFromJson<Contract>(contractJson),
  url: databaseUrl,
});

const api = new Elysia({ adapter: node(), prefix: "/api" })
  .get("/health", async ({ status }) => {
    try {
      await db.orm.public.Project.first();
      return { database: "connected" } as const;
    } catch (error) {
      console.error("Database health check failed", error);
      return status(503, { database: "unavailable" } as const);
    }
  })
  .get("/projects", () => db.orm.public.Project.orderBy(project => project.id.desc()).all())
  .post("/projects", async ({ body, status }) => {
    return status(201, await db.orm.public.Project.create({ name: body.name.trim() }));
  }, { body: t.Object({ name: t.String({ pattern: "\\S" }) }) });

export type App = typeof api;

api.listen({ hostname: "0.0.0.0", port: 3002 });

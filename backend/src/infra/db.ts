import "dotenv/config";
import pgvector from "@prisma/orm-extension-pgvector/runtime";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import pg from "pg";
import type { Contract } from "../../prisma/contract.d.ts";
import contractJson from "../../prisma/contract.json" with { type: "json" };

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, allowExitOnIdle: true });

export const db = postgres({
  contract: contractFromJson<Contract>(contractJson),
  extensions: [pgvector],
  pg: pool,
});

export type Database = typeof db;

export function checkDatabase() {
  return db.orm.public.Project.select("id").first();
}

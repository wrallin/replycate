import { defineConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";
import { databaseUrl } from "./database-url.ts";

export default definePrismaConfig({
  orm: defineConfig({
    contract: "./prisma/contract.prisma",
    db: { connection: databaseUrl },
  }),
});

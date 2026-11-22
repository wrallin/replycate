import "dotenv/config";
import pgvector from "@prisma/orm-extension-pgvector/control";
import { defineConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  orm: defineConfig({
    contract: "./prisma/contract.prisma",
    extensions: [pgvector],
    db: { connection: process.env.DATABASE_URL },
  }),
});

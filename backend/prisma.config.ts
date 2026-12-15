import { defineConfig } from "prisma/config";
import "dotenv/config";
import { resolveMigrationDatabaseUrl } from "./src/config/database-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveMigrationDatabaseUrl(process.env),
  },
});

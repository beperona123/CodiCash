import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { resolveRuntimeDatabaseUrl } from "../config/database-url";
import { ENV } from "../config/env";

const { Pool } = pg;

const pool = new Pool({
  connectionString: resolveRuntimeDatabaseUrl(ENV.DATABASE_URL),
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 30000,
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter,
  log: ENV.NODE_ENV === "test" ? ["error"] : ["query", "info", "warn", "error"],
});

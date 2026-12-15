import { describe, expect, it } from "vitest";
import {
  resolveMigrationDatabaseUrl,
  resolveRuntimeDatabaseUrl,
} from "../../config/database-url";

describe("Database URL resolution (Neon serverless + local Postgres)", () => {
  it("preserves non-Neon PostgreSQL URLs untouched for migrations and runtime", () => {
    const localUrl = "postgresql://postgres:postgres@localhost:5555/codicash_test?schema=public";

    expect(resolveMigrationDatabaseUrl({ DATABASE_URL: localUrl })).toBe(localUrl);
    expect(resolveRuntimeDatabaseUrl(localUrl)).toBe(localUrl);
  });

  it("converts a Neon pooler URL into a direct unpooled migration URL without channel_binding", () => {
    const neonPoolerUrl =
      "postgresql://neondb_owner:secret@ep-ancient-fog-b6qz1pwa-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

    const migrationUrl = resolveMigrationDatabaseUrl({ DATABASE_URL: neonPoolerUrl });
    const parsed = new URL(migrationUrl);

    expect(parsed.hostname).toBe("ep-ancient-fog-b6qz1pwa.c-2.sa-east-1.aws.neon.tech");
    expect(parsed.searchParams.get("sslmode")).toBe("require");
    expect(parsed.searchParams.get("channel_binding")).toBeNull();
    expect(parsed.searchParams.get("connect_timeout")).toBe("30");
  });

  it("prefers DIRECT_URL or DATABASE_URL_UNPOOLED over DATABASE_URL for migrations", () => {
    const pooled =
      "postgresql://user:pass@ep-demo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require";
    const direct =
      "postgresql://user:pass@ep-demo.us-east-2.aws.neon.tech/neondb?sslmode=require&connect_timeout=45";

    const fromDirect = resolveMigrationDatabaseUrl({
      DATABASE_URL: pooled,
      DIRECT_URL: direct,
    });
    expect(new URL(fromDirect).hostname).toBe("ep-demo.us-east-2.aws.neon.tech");
    expect(new URL(fromDirect).searchParams.get("connect_timeout")).toBe("45");

    const fromUnpooled = resolveMigrationDatabaseUrl({
      DATABASE_URL: pooled,
      DATABASE_URL_UNPOOLED: direct,
    });
    expect(new URL(fromUnpooled).hostname).toBe("ep-demo.us-east-2.aws.neon.tech");
  });

  it("keeps the Neon pooler hostname for runtime queries while ensuring sslmode and connect_timeout", () => {
    const neonPoolerUrl =
      "postgresql://neondb_owner:secret@ep-ancient-fog-b6qz1pwa-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

    const runtimeUrl = resolveRuntimeDatabaseUrl(neonPoolerUrl);
    const parsed = new URL(runtimeUrl);

    expect(parsed.hostname).toBe("ep-ancient-fog-b6qz1pwa-pooler.c-2.sa-east-1.aws.neon.tech");
    expect(parsed.searchParams.get("sslmode")).toBe("require");
    expect(parsed.searchParams.get("channel_binding")).toBeNull();
    expect(parsed.searchParams.get("connect_timeout")).toBe("30");
  });

  it("throws a descriptive error when no database URL is defined", () => {
    expect(() => resolveMigrationDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});

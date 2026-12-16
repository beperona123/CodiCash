import { describe, expect, it, vi } from "vitest";
import {
  checkDatabaseConnection,
  classifyDbConnectionError,
  formatSafeDatabaseTarget,
} from "../../config/db-preflight";

describe("Database preflight connection check (unmasking Prisma P1001)", () => {
  it("redacts credentials and only exposes host, port, and database name", () => {
    const target = formatSafeDatabaseTarget(
      "postgresql://neondb_owner:SuperSecret123!@ep-ancient-fog-b6qz1pwa.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require",
    );

    expect(target).toBe("ep-ancient-fog-b6qz1pwa.c-2.sa-east-1.aws.neon.tech:5432/neondb");
    expect(target).not.toContain("neondb_owner");
    expect(target).not.toContain("SuperSecret123");
  });

  it("classifies auth and missing database errors as non-retryable and network/cold-start errors as retryable", () => {
    expect(
      classifyDbConnectionError({
        code: "28P01",
        message: "password authentication failed for user 'neondb_owner'",
      }),
    ).toEqual({
      retryable: false,
      code: "28P01",
      reason: "Credenciais inválidas (usuário ou senha incorretos na DATABASE_URL).",
    });

    expect(
      classifyDbConnectionError({
        code: "3D000",
        message: 'database "wrongdb" does not exist',
      }),
    ).toEqual({
      retryable: false,
      code: "3D000",
      reason: "Banco de dados informado na DATABASE_URL não existe.",
    });

    expect(
      classifyDbConnectionError({
        code: "ETIMEDOUT",
        message: "Connection terminated due to connection timeout",
      }).retryable,
    ).toBe(true);

    expect(
      classifyDbConnectionError({
        code: "57P03",
        message: "the database system is starting up",
      }).retryable,
    ).toBe(true);
  });

  it("fails fast without retrying on authentication errors (28P01)", async () => {
    const connectFn = vi.fn().mockRejectedValue({
      code: "28P01",
      message: "password authentication failed",
    });

    await expect(
      checkDatabaseConnection({
        connectionString: "postgresql://user:bad@localhost:5432/test_db",
        maxRetries: 5,
        retryDelayMs: 1,
        connectFn,
      }),
    ).rejects.toMatchObject({ code: "28P01" });

    expect(connectFn).toHaveBeenCalledTimes(1);
  });

  it("retries transient cold-start errors until connection succeeds", async () => {
    const connectFn = vi
      .fn()
      .mockRejectedValueOnce({ code: "57P03", message: "database is starting up" })
      .mockResolvedValueOnce(undefined);

    const result = await checkDatabaseConnection({
      connectionString: "postgresql://user:pass@localhost:5432/test_db",
      maxRetries: 3,
      retryDelayMs: 1,
      connectFn,
    });

    expect(result).toEqual({ attempts: 2, target: "localhost:5432/test_db" });
    expect(connectFn).toHaveBeenCalledTimes(2);
  });
});

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { describe, expect, it } from "vitest";
import { parseEnv } from "../../config/env-schema";

const currentDir = dirname(fileURLToPath(import.meta.url));
const backendEnvExamplePath = resolve(currentDir, "../../../.env.example");
const parsedExample = dotenv.parse(readFileSync(backendEnvExamplePath, "utf-8"));

describe("Environment configuration (env-schema + .env.example)", () => {
  it("parses backend/.env.example successfully with typed values", () => {
    const env = parseEnv(parsedExample);

    expect(env.DATABASE_URL).toMatch(/^postgresql:\/\//);
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.BOT_REQUIRED_PERMISSIONS_INT).toBe(3073);
    expect(env.DISCORD_BOT_TOKEN.length).toBeGreaterThanOrEqual(30);
  });

  it("accepts valid PORT boundary values (1 and 65535)", () => {
    expect(parseEnv({ ...parsedExample, PORT: "1" }).PORT).toBe(1);
    expect(parseEnv({ ...parsedExample, PORT: "65535" }).PORT).toBe(65535);
  });

  it("rejects invalid or missing required variables", () => {
    expect(() =>
      parseEnv({
        ...parsedExample,
        DATABASE_URL: undefined,
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        JWT_SECRET: "short",
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        DISCORD_BOT_TOKEN: "too_short_token",
      }),
    ).toThrow(/DISCORD_BOT_TOKEN/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        PORT: "0",
      }),
    ).toThrow(/PORT/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        PORT: "3000.5",
      }),
    ).toThrow(/PORT/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        PORT: "65536",
      }),
    ).toThrow(/PORT/);
  });
});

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
    expect(env.API_URL).toBe("http://localhost:3000");
    expect(env.FRONTEND_URL).toBe("http://localhost:5173");
    expect(env.CORS_ORIGIN).toEqual(["http://localhost:5173"]);
    expect(env.BOT_REQUIRED_PERMISSIONS_INT).toBe(3073);
    expect(env.DISCORD_BOT_TOKEN.length).toBeGreaterThanOrEqual(30);
  });

  it("normalizes trailing slashes and parses multiple CORS origins", () => {
    const env = parseEnv({
      ...parsedExample,
      API_URL: "https://api.codicash.dev///",
      FRONTEND_URL: "https://app.codicash.dev/",
      CORS_ORIGIN: "http://localhost:5173/, https://app.codicash.dev/ ",
    });

    expect(env.API_URL).toBe("https://api.codicash.dev");
    expect(env.FRONTEND_URL).toBe("https://app.codicash.dev");
    expect(env.CORS_ORIGIN).toEqual(["http://localhost:5173", "https://app.codicash.dev"]);
  });

  it("applies default URLs when API_URL, FRONTEND_URL, and CORS_ORIGIN are omitted", () => {
    const { API_URL: _a, FRONTEND_URL: _f, CORS_ORIGIN: _c, ...minimalEnv } = parsedExample;
    const env = parseEnv(minimalEnv);

    expect(env.API_URL).toBe("http://localhost:3000");
    expect(env.FRONTEND_URL).toBe("http://localhost:5173");
    expect(env.CORS_ORIGIN).toEqual(["http://localhost:5173"]);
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

    expect(() =>
      parseEnv({
        ...parsedExample,
        API_URL: "not-a-valid-url",
      }),
    ).toThrow(/API_URL/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        FRONTEND_URL: "invalid-frontend-url",
      }),
    ).toThrow(/FRONTEND_URL/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        CORS_ORIGIN: "http://localhost:5173,invalid-origin",
      }),
    ).toThrow(/CORS_ORIGIN/);

    expect(() =>
      parseEnv({
        ...parsedExample,
        CORS_ORIGIN: " , ",
      }),
    ).toThrow(/CORS_ORIGIN/);
  });
});

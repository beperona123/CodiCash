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
    expect(env.DEMO_MODE).toBe(false);
    expect(env.ENABLE_CRON_JOBS).toBe(true);
    expect(env.COOKIE_SAME_SITE).toBe("lax");
    expect(env.HOST).toBe("0.0.0.0");
  });

  it("defaults HOST to IPv6 dual-stack '::' in production and respects explicit HOST override", () => {
    const prodEnv = parseEnv({
      ...parsedExample,
      NODE_ENV: "production",
    });
    expect(prodEnv.HOST).toBe("::");

    const customHostEnv = parseEnv({
      ...parsedExample,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
    });
    expect(customHostEnv.HOST).toBe("127.0.0.1");
  });

  it("allows omitting SMTP and Discord credentials when DEMO_MODE=true and disables crons by default", () => {
    const {
      ENABLE_CRON_JOBS: _ecj,
      EMAIL_USER: _eu,
      EMAIL_PASS: _ep,
      DISCORD_CLIENT_ID: _dci,
      DISCORD_CLIENT_SECRET: _dcs,
      DISCORD_REDIRECT_URI: _dru,
      DISCORD_BOT_TOKEN: _dbt,
      DISCORD_TARGET_GUILD_ID: _dtg,
      BOT_REQUIRED_PERMISSIONS_INT: _brp,
      ...coreOnlyEnv
    } = parsedExample;

    const env = parseEnv({
      ...coreOnlyEnv,
      DEMO_MODE: "true",
    });

    expect(env.DEMO_MODE).toBe(true);
    expect(env.ENABLE_CRON_JOBS).toBe(false);
    expect(env.DEMO_ADMIN_EMAIL).toBe("demo@codicash.dev");
    expect(env.DEMO_RESET_TTL_HOURS).toBe(6);
    expect(env.DEMO_MAX_RECORDS).toBe(150);
  });

  it("respects explicit ENABLE_CRON_JOBS and COOKIE_SAME_SITE overrides", () => {
    const env = parseEnv({
      ...parsedExample,
      DEMO_MODE: "true",
      ENABLE_CRON_JOBS: "true",
      COOKIE_SAME_SITE: "none",
      DEMO_RESET_TTL_HOURS: "12",
      DEMO_MAX_RECORDS: "80",
    });

    expect(env.ENABLE_CRON_JOBS).toBe(true);
    expect(env.COOKIE_SAME_SITE).toBe("none");
    expect(env.DEMO_RESET_TTL_HOURS).toBe(12);
    expect(env.DEMO_MAX_RECORDS).toBe(80);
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

  it("enables demo mode automatically when DEMO_MODE=auto and external credentials are missing or placeholders", () => {
    const {
      ENABLE_CRON_JOBS: _ecj,
      EMAIL_USER: _eu,
      EMAIL_PASS: _ep,
      DISCORD_CLIENT_ID: _dci,
      DISCORD_CLIENT_SECRET: _dcs,
      DISCORD_REDIRECT_URI: _dru,
      DISCORD_BOT_TOKEN: _dbt,
      DISCORD_TARGET_GUILD_ID: _dtg,
      BOT_REQUIRED_PERMISSIONS_INT: _brp,
      ...coreOnlyEnv
    } = parsedExample;

    const withoutExternal = parseEnv({
      ...coreOnlyEnv,
      DEMO_MODE: "auto",
    });
    expect(withoutExternal.DEMO_MODE).toBe(true);
    expect(withoutExternal.ENABLE_CRON_JOBS).toBe(false);

    const { ENABLE_CRON_JOBS: _ecj2, ...placeholdersWithoutCronOverride } = parsedExample;
    const withPlaceholders = parseEnv({
      ...placeholdersWithoutCronOverride,
      DEMO_MODE: "auto",
    });
    expect(withPlaceholders.DEMO_MODE).toBe(true);
    expect(withPlaceholders.ENABLE_CRON_JOBS).toBe(false);
  });

  it("runs in full mode when DEMO_MODE=auto and real SMTP + Discord credentials are provided", () => {
    const env = parseEnv({
      ...parsedExample,
      DEMO_MODE: "auto",
      EMAIL_USER: "alerts@codicash.com.br",
      EMAIL_PASS: "app-password-real-1234",
      DISCORD_CLIENT_ID: "123456789012345678",
      DISCORD_CLIENT_SECRET: "real_discord_oauth_secret_value",
      DISCORD_REDIRECT_URI: "http://localhost:3000/auth/discord/callback",
      DISCORD_BOT_TOKEN: "MTIzNDU2Nzg5MDEyMzQ1Njc4.GhIjKl.MnOpQrStUvWxYz0123456789",
      DISCORD_TARGET_GUILD_ID: "987654321098765432",
      BOT_REQUIRED_PERMISSIONS_INT: "3073",
    });

    expect(env.DEMO_MODE).toBe(false);
    expect(env.ENABLE_CRON_JOBS).toBe(true);
  });
});

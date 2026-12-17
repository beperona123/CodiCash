import { z } from "zod";

const normalizeUrl = (url: string): string => url.replace(/\/+$/, "");

const httpUrlSchema = (fieldName: string) =>
  z.string().trim().url(`${fieldName} deve ser uma URL válida`).transform(normalizeUrl);

const demoModeStringSchema = z.enum(["true", "false", "auto"]);

const PLACEHOLDER_EXTERNAL_VALUES = new Set([
  "noreply@example.com",
  "000000000000000000",
]);

function isPlaceholderCredential(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    PLACEHOLDER_EXTERNAL_VALUES.has(lower) ||
    lower.startsWith("replace_with_") ||
    lower.startsWith("demo_disabled_") ||
    lower.startsWith("demo-disabled@")
  );
}

function hasRealExternalCredentials(data: {
  EMAIL_USER?: string;
  EMAIL_PASS?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  DISCORD_REDIRECT_URI?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_TARGET_GUILD_ID?: string;
  BOT_REQUIRED_PERMISSIONS_INT?: string;
}): boolean {
  if (
    isPlaceholderCredential(data.EMAIL_USER) ||
    isPlaceholderCredential(data.EMAIL_PASS) ||
    isPlaceholderCredential(data.DISCORD_CLIENT_ID) ||
    isPlaceholderCredential(data.DISCORD_CLIENT_SECRET) ||
    isPlaceholderCredential(data.DISCORD_BOT_TOKEN) ||
    isPlaceholderCredential(data.DISCORD_TARGET_GUILD_ID)
  ) {
    return false;
  }

  return (
    z.string().email().safeParse(data.EMAIL_USER).success &&
    (data.EMAIL_PASS?.length ?? 0) >= 10 &&
    (data.DISCORD_CLIENT_ID?.length ?? 0) >= 5 &&
    (data.DISCORD_CLIENT_SECRET?.length ?? 0) >= 5 &&
    z.string().url().safeParse(data.DISCORD_REDIRECT_URI).success &&
    (data.DISCORD_BOT_TOKEN?.length ?? 0) >= 30 &&
    /^\d+$/.test(data.DISCORD_TARGET_GUILD_ID ?? "") &&
    /^\d+$/.test(data.BOT_REQUIRED_PERMISSIONS_INT ?? "")
  );
}

const optionalBooleanStringSchema = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true"));

const baseEnvSchema = z.object({
  // --------------------------
  // CORE
  // --------------------------
  DATABASE_URL: z
    .string()
    .url("DATABASE_URL deve ser uma URL válida")
    .min(10, "DATABASE_URL é muito curta"),

  PORT: z
    .string()
    .default("3000")
    .transform(Number)
    .refine(
      (v) => Number.isInteger(v) && v > 0 && v <= 65535,
      "PORT deve ser um número entre 1 e 65535",
    ),

  HOST: z.string().trim().min(1).optional(),

  NODE_ENV: z
    .string()
    .trim()
    .pipe(z.enum(["development", "production", "test"])),

  // --------------------------
  // DEMO & SERVERLESS MODE
  // --------------------------
  DEMO_MODE: demoModeStringSchema.default("false"),

  ENABLE_CRON_JOBS: optionalBooleanStringSchema,

  COOKIE_SAME_SITE: z.enum(["lax", "none", "strict"]).default("lax"),

  DEMO_ADMIN_EMAIL: z
    .string()
    .email("DEMO_ADMIN_EMAIL deve ser um e-mail válido")
    .default("demo@codicash.dev"),

  DEMO_ADMIN_PASSWORD: z
    .string()
    .min(8, "DEMO_ADMIN_PASSWORD deve ter no mínimo 8 caracteres")
    .default("Demo@1234"),

  DEMO_RESET_TTL_HOURS: z
    .string()
    .default("6")
    .transform(Number)
    .refine(
      (v) => Number.isInteger(v) && v >= 1 && v <= 168,
      "DEMO_RESET_TTL_HOURS deve ser um inteiro entre 1 e 168",
    ),

  DEMO_MAX_RECORDS: z
    .string()
    .default("150")
    .transform(Number)
    .refine(
      (v) => Number.isInteger(v) && v >= 10 && v <= 5000,
      "DEMO_MAX_RECORDS deve ser um inteiro entre 10 e 5000",
    ),

  STATIC_FRONTEND_DIR: z.string().trim().optional(),

  // --------------------------
  // URLS & CORS
  // --------------------------
  API_URL: httpUrlSchema("API_URL").default("http://localhost:3000"),

  FRONTEND_URL: httpUrlSchema("FRONTEND_URL").default("http://localhost:5173"),

  CORS_ORIGIN: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => normalizeUrl(origin.trim()))
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().url("CORS_ORIGIN deve conter apenas URLs válidas"))
        .min(1, "CORS_ORIGIN deve informar pelo menos uma origem válida"),
    ),

  // --------------------------
  // JWT CONFIG
  // --------------------------
  JWT_SECRET: z.string().min(16, "JWT_SECRET deve ter no mínimo 16 caracteres"),

  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, "JWT_EXPIRES_IN deve seguir o formato: '15m', '1h', '7d' etc."),

  JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET deve ter no mínimo 16 caracteres"),

  JWT_REFRESH_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, "JWT_REFRESH_EXPIRES_IN deve seguir o formato: '1d', '12h' etc."),

  // --------------------------
  // COOKIES
  // --------------------------
  COOKIE_SECRET: z.string().min(16, "COOKIE_SECRET deve ter no mínimo 16 caracteres"),

  // --------------------------
  // EMAIL SERVICE (opcional em DEMO_MODE=true)
  // --------------------------
  EMAIL_USER: z.string().optional(),

  EMAIL_PASS: z.string().optional(),

  // --------------------------
  // DISCORD OAUTH & BOT (opcional em DEMO_MODE=true)
  // --------------------------
  DISCORD_CLIENT_ID: z.string().optional(),

  DISCORD_CLIENT_SECRET: z.string().optional(),

  DISCORD_REDIRECT_URI: z.string().optional(),

  DISCORD_BOT_TOKEN: z.string().optional(),

  DISCORD_TARGET_GUILD_ID: z.string().optional(),

  BOT_REQUIRED_PERMISSIONS_INT: z.string().optional(),
});

export const envSchema = baseEnvSchema
  .superRefine((data, ctx) => {
    if (data.DEMO_MODE === "true" || data.DEMO_MODE === "auto") {
      return;
    }

    if (!data.EMAIL_USER || !z.string().email().safeParse(data.EMAIL_USER).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["EMAIL_USER"],
        message: "EMAIL_USER deve ser um e-mail válido",
      });
    }

    if (!data.EMAIL_PASS || data.EMAIL_PASS.length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["EMAIL_PASS"],
        message: "EMAIL_PASS deve ter no mínimo 10 caracteres",
      });
    }

    if (!data.DISCORD_CLIENT_ID || data.DISCORD_CLIENT_ID.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISCORD_CLIENT_ID"],
        message: "DISCORD_CLIENT_ID muito curto",
      });
    }

    if (!data.DISCORD_CLIENT_SECRET || data.DISCORD_CLIENT_SECRET.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISCORD_CLIENT_SECRET"],
        message: "DISCORD_CLIENT_SECRET muito curto",
      });
    }

    if (!data.DISCORD_REDIRECT_URI || !z.string().url().safeParse(data.DISCORD_REDIRECT_URI).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISCORD_REDIRECT_URI"],
        message: "DISCORD_REDIRECT_URI deve ser uma URL válida",
      });
    }

    if (!data.DISCORD_BOT_TOKEN || data.DISCORD_BOT_TOKEN.length < 30) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISCORD_BOT_TOKEN"],
        message: "DISCORD_BOT_TOKEN parece inválido",
      });
    }

    if (!data.DISCORD_TARGET_GUILD_ID || !/^\d+$/.test(data.DISCORD_TARGET_GUILD_ID)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISCORD_TARGET_GUILD_ID"],
        message: "DISCORD_TARGET_GUILD_ID deve ser apenas números",
      });
    }

    if (!data.BOT_REQUIRED_PERMISSIONS_INT || !/^\d+$/.test(data.BOT_REQUIRED_PERMISSIONS_INT)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BOT_REQUIRED_PERMISSIONS_INT"],
        message: "BOT_REQUIRED_PERMISSIONS_INT deve ser um número",
      });
    }
  })
  .transform((data) => {
    const resolvedDemoMode =
      data.DEMO_MODE === "true"
        ? true
        : data.DEMO_MODE === "auto"
          ? !hasRealExternalCredentials(data)
          : false;

    return {
      ...data,
      DEMO_MODE: resolvedDemoMode,
      HOST: data.HOST ?? (data.NODE_ENV === "production" ? "::" : "0.0.0.0"),
      ENABLE_CRON_JOBS: data.ENABLE_CRON_JOBS ?? !resolvedDemoMode,
      EMAIL_USER: data.EMAIL_USER ?? "demo-disabled@codicash.dev",
      EMAIL_PASS: data.EMAIL_PASS ?? "demo_disabled_smtp_password",
      DISCORD_CLIENT_ID: data.DISCORD_CLIENT_ID ?? "000000000000000000",
      DISCORD_CLIENT_SECRET: data.DISCORD_CLIENT_SECRET ?? "demo_disabled_discord_secret",
      DISCORD_REDIRECT_URI:
        data.DISCORD_REDIRECT_URI ?? `${data.API_URL}/auth/discord/callback`,
      DISCORD_BOT_TOKEN:
        data.DISCORD_BOT_TOKEN ?? "demo_disabled_discord_bot_token_placeholder_30chars",
      DISCORD_TARGET_GUILD_ID: data.DISCORD_TARGET_GUILD_ID ?? "000000000000000000",
      BOT_REQUIRED_PERMISSIONS_INT: /^\d+$/.test(data.BOT_REQUIRED_PERMISSIONS_INT ?? "")
        ? Number(data.BOT_REQUIRED_PERMISSIONS_INT)
        : 3073,
    };
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Variáveis de ambiente inválidas: ${details}`);
  }

  return result.data;
}

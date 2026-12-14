import { z } from "zod";

const normalizeUrl = (url: string): string => url.replace(/\/+$/, "");

const httpUrlSchema = (fieldName: string) =>
  z.string().trim().url(`${fieldName} deve ser uma URL válida`).transform(normalizeUrl);

export const envSchema = z.object({
  // --------------------------
  // CORE
  // --------------------------
  DATABASE_URL: z
    .string()
    .url("DATABASE_URL deve ser uma URL válida")
    .min(10, "DATABASE_URL é muito curta"),

  PORT: z
    .string()
    .transform(Number)
    .refine(
      (v) => Number.isInteger(v) && v > 0 && v <= 65535,
      "PORT deve ser um número entre 1 e 65535",
    ),

  NODE_ENV: z
    .string()
    .trim()
    .pipe(z.enum(["development", "production", "test"])),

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
  // EMAIL SERVICE
  // --------------------------
  EMAIL_USER: z.string().email("EMAIL_USER deve ser um e-mail válido"),

  EMAIL_PASS: z.string().min(10, "EMAIL_PASS deve ter no mínimo 10 caracteres"),

  // --------------------------
  // DISCORD OAUTH
  // --------------------------
  DISCORD_CLIENT_ID: z.string().min(5, "DISCORD_CLIENT_ID muito curto"),

  DISCORD_CLIENT_SECRET: z.string().min(5, "DISCORD_CLIENT_SECRET muito curto"),

  DISCORD_REDIRECT_URI: z.string().url("DISCORD_REDIRECT_URI deve ser uma URL válida"),

  // --------------------------
  // DISCORD BOT
  // --------------------------
  DISCORD_BOT_TOKEN: z.string().min(30, "DISCORD_BOT_TOKEN parece inválido"),

  DISCORD_TARGET_GUILD_ID: z
    .string()
    .regex(/^\d+$/, "DISCORD_TARGET_GUILD_ID deve ser apenas números"),

  BOT_REQUIRED_PERMISSIONS_INT: z
    .string()
    .regex(/^\d+$/, "BOT_REQUIRED_PERMISSIONS_INT deve ser um número")
    .transform(Number),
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

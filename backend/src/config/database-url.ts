export interface DatabaseUrlEnv {
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  DATABASE_URL_UNPOOLED?: string;
}

const NEON_HOST_SUFFIX = ".neon.tech";
const DEFAULT_NEON_CONNECT_TIMEOUT_SECONDS = "30";

function normalizeNeonUrl(rawUrl: string, options: { unpooled: boolean }): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  if (!parsed.hostname.endsWith(NEON_HOST_SUFFIX)) {
    return rawUrl;
  }

  if (options.unpooled) {
    parsed.hostname = parsed.hostname.replace(/-pooler(?=\.)/, "");
  }

  // Prisma's Rust schema-engine and some TLS stacks fail with P1001 when channel_binding=require is forced.
  parsed.searchParams.delete("channel_binding");

  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", "require");
  }

  if (!parsed.searchParams.has("connect_timeout")) {
    parsed.searchParams.set("connect_timeout", DEFAULT_NEON_CONNECT_TIMEOUT_SECONDS);
  }

  return parsed.toString();
}

export function resolveMigrationDatabaseUrl(envVars: DatabaseUrlEnv): string {
  const direct = envVars.DIRECT_URL?.trim() || envVars.DATABASE_URL_UNPOOLED?.trim();
  const base = direct || envVars.DATABASE_URL?.trim();

  if (!base) {
    throw new Error(
      "DATABASE_URL não definida. Informe DATABASE_URL (ou DIRECT_URL) para executar migrações do Prisma.",
    );
  }

  return normalizeNeonUrl(base, { unpooled: true });
}

export function resolveRuntimeDatabaseUrl(databaseUrl: string): string {
  return normalizeNeonUrl(databaseUrl.trim(), { unpooled: false });
}

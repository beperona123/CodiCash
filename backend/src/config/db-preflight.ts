import pg from "pg";

export interface DbErrorLike {
  code?: string;
  message?: string;
}

export interface DbErrorClassification {
  retryable: boolean;
  code: string;
  reason: string;
}

export interface CheckDatabaseConnectionOptions {
  connectionString: string;
  maxRetries?: number;
  retryDelayMs?: number;
  connectionTimeoutMillis?: number;
  connectFn?: (connectionString: string) => Promise<void>;
  onRetry?: (attempt: number, maxRetries: number, error: DbErrorClassification) => void;
}

const NON_RETRYABLE_REASONS: Record<string, string> = {
  "28P01": "Credenciais inválidas (usuário ou senha incorretos na DATABASE_URL).",
  "28000": "Falha de autenticação/autorização rejeitada pelo servidor PostgreSQL.",
  "3D000": "Banco de dados informado na DATABASE_URL não existe.",
  ENOTFOUND: "Hostname do banco na DATABASE_URL não pôde ser resolvido via DNS.",
};

export function formatSafeDatabaseTarget(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    const port = parsed.port || "5432";
    const database = parsed.pathname.replace(/^\/+/, "") || "(default)";
    return `${parsed.hostname}:${port}/${database}`;
  } catch {
    return "<unparseable-database-url>";
  }
}

export function classifyDbConnectionError(error: unknown): DbErrorClassification {
  const err = (error ?? {}) as DbErrorLike;
  const code = typeof err.code === "string" && err.code.length > 0 ? err.code : "UNKNOWN";
  const message = typeof err.message === "string" ? err.message : String(error);

  if (code in NON_RETRYABLE_REASONS) {
    return {
      retryable: false,
      code,
      reason: NON_RETRYABLE_REASONS[code],
    };
  }

  return {
    retryable: true,
    code,
    reason: message,
  };
}

async function defaultConnect(
  connectionString: string,
  connectionTimeoutMillis: number,
): Promise<void> {
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis,
  });

  try {
    await client.connect();
    await client.query("SELECT 1");
  } finally {
    await client.end().catch(() => undefined);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function checkDatabaseConnection(
  options: CheckDatabaseConnectionOptions,
): Promise<{ attempts: number; target: string }> {
  const {
    connectionString,
    maxRetries = 5,
    retryDelayMs = 3000,
    connectionTimeoutMillis = 15000,
    connectFn = (url) => defaultConnect(url, connectionTimeoutMillis),
    onRetry,
  } = options;

  const target = formatSafeDatabaseTarget(connectionString);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await connectFn(connectionString);
      return { attempts: attempt, target };
    } catch (error) {
      const classification = classifyDbConnectionError(error);

      if (!classification.retryable || attempt === maxRetries) {
        throw error;
      }

      onRetry?.(attempt, maxRetries, classification);
      await sleep(retryDelayMs);
    }
  }

  throw new Error(`Não foi possível conectar ao banco em ${target}.`);
}

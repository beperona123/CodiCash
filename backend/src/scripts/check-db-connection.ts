import "dotenv/config";
import { resolveMigrationDatabaseUrl } from "../config/database-url";
import {
  checkDatabaseConnection,
  classifyDbConnectionError,
  formatSafeDatabaseTarget,
} from "../config/db-preflight";

async function main() {
  const migrationUrl = resolveMigrationDatabaseUrl(process.env);
  const target = formatSafeDatabaseTarget(migrationUrl);

  console.log(`Verificando conectividade com o banco (${target})...`);

  try {
    const result = await checkDatabaseConnection({
      connectionString: migrationUrl,
      maxRetries: 5,
      retryDelayMs: 3000,
      connectionTimeoutMillis: 15000,
      onRetry: (attempt, maxRetries, info) => {
        console.warn(
          `Tentativa ${attempt}/${maxRetries} falhou [${info.code}]: ${info.reason}. Aguardando 3s...`,
        );
      },
    });

    console.log(
      `Conectividade com o banco validada em ${result.attempts} tentativa(s) (${result.target}).`,
    );
  } catch (error) {
    const info = classifyDbConnectionError(error);
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error(
      `Falha ao conectar ao banco (${target}) [${info.code}]: ${info.reason} | detalhe: ${rawMessage}`,
    );
    process.exit(1);
  }
}

main();

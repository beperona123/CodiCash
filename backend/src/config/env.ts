import dotenv from "dotenv";
import { z } from "zod";
import { envSchema, parseEnv, type Env } from "./env-schema";

const envFile =
  process.env.NODE_ENV === "test"
    ? ".env.test"
    : process.env.NODE_ENV === "development"
      ? ".env.local"
      : ".env";

dotenv.config({ path: envFile });

export { envSchema, parseEnv, type Env };

export const env = envSchema.safeParse(process.env);

if (!env.success) {
  console.error("❌ Variáveis de ambiente inválidas:\n", z.prettifyError(env.error));
  process.exit(1);
}

export const ENV: Env = env.data;

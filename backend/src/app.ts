import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyJwt from "@fastify/jwt";
import cookie from "@fastify/cookie";
import fastifyOauth2 from "@fastify/oauth2";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import { randomUUID } from "crypto";
import { ENV } from "./config/env";
import { swaggerConfig } from "./config/swagger";
import { prisma } from "./lib/prisma";
import { ensureDemoDataReady, isDemoBlockedRequest } from "./services/demo-service";
import { demoRoutes } from "./routes/demo/demo-routes";
import { createUserRoute } from "./routes/users/create-user-route";
import { deleteUserRoute } from "./routes/users/delete-current-user-route";
import { authLoginRoute } from "./routes/auth/auth-login-route";
import { readUserProfileRoute } from "./routes/users/read-user-profile-route";
import { updateUserProfileRoute } from "./routes/users/update-user-profile-route";
import { authLogoutRoute } from "./routes/auth/auth-logout-route";
import { authRefreshRoute } from "./routes/auth/auth-refresh-route";
import fp from "./plugins/fastify-plugin";
import { updateUserEmailNotificationRoute } from "./routes/users/update-user-email-notification-route";
import { updateUserDiscordNotificationRoute } from "./routes/users/update-user-discord-notification-route";
import { twoFactorVerifyRoute } from "./routes/auth/two-factor-verify-route";
import type { Payload } from "./types/auth/refresh-token-types.ts";
import { updateUserTwoFactorAuthRoute } from "./routes/users/update-user-two-factor-auth-route";
import { resendTwoFactor } from "./routes/auth/resend-two-factor-route";
import { verifyPasswordRoute } from "./routes/auth/verify-password-route";
import { updateUserPasswordRoute } from "./routes/users/update-user-password-route";
import { verifyEmailRoute } from "./routes/auth/verify-email-route";
import { resetPasswordRoute } from "./routes/auth/reset-password-route";
import { createSaleRoute } from "./routes/sales/create-sale-route";
import { updateSaleRoute } from "./routes/sales/update-sale-route";
import { readAllSalesRoute } from "./routes/sales/read-all-sales-route";
import { deleteSaleRoute } from "./routes/sales/delete-sale-route";
import { readFilteredSalesRoute } from "./routes/sales/read-filtered-sales-route";
import { readDateFilteredSalesRoute } from "./routes/sales/read-date-filtered-sales-route";
import { getSalesChartsDataRoute } from "./routes/sales/get-sales-charts-data-route";
import { getSalesKPIsRoute } from "./routes/sales/get-sales-kpis-data-route";
import { createExpenseRoute } from "./routes/expenses/create-expense-route";
import { readFilteredExpensesRoute } from "./routes/expenses/read-filtered-expenses-route";
import { deleteExpenseRoute } from "./routes/expenses/delete-expense-route";
import { updateExpenseRoute } from "./routes/expenses/update-expense-route";
import { getExpensesChartsDataRoute } from "./routes/expenses/get-expenses-charts-route";
import { getExpensesKPIsRoute } from "./routes/expenses/get-expenses-kpis-data-route";
import { getOverviewKPIsRoute } from "./routes/overview/get-overview-kpis-data-route";
import { getOverviewChartsDataRoute } from "./routes/overview/get-overview-charts-data-route";
import { authLinkDiscordRoute } from "./routes/auth/auth-link-discord-route";
import { AuthCallbackDiscordRoute } from "./routes/auth/auth-callback-discord-route";
import { authUnlinkDiscordRoute } from "./routes/auth/auth-unlink-discord-route";
import { getDiscordLinkedRoute } from "./routes/auth/get-discord-linked-route";
import { getAuthStateFunction } from "./functions/auth/get-auth-state-function";
import type { FastifyInstance } from "fastify";

export interface CreateAppOptions {
  demoMode?: boolean;
  demoMaxRecords?: number;
  staticDir?: string;
  enableRateLimit?: boolean;
}

const API_ONLY_PREFIXES = [
  "/docs",
  "/health",
  "/demo/",
  "/users/",
  "/sales/",
  "/expenses/",
  "/overview/",
  "/auth/",
  "/2fa/",
];

export async function createApp(options: CreateAppOptions = {}): Promise<FastifyInstance> {
  const demoMode = options.demoMode ?? ENV.DEMO_MODE;
  const demoMaxRecords = options.demoMaxRecords ?? ENV.DEMO_MAX_RECORDS;
  const configuredStaticDir = options.staticDir ?? ENV.STATIC_FRONTEND_DIR;
  const resolvedStaticDir = configuredStaticDir ? resolve(configuredStaticDir) : undefined;
  const hasStaticFrontend = Boolean(resolvedStaticDir && existsSync(resolvedStaticDir));
  const enableRateLimit = options.enableRateLimit ?? ENV.NODE_ENV !== "test";

  const app = Fastify({ logger: true });

  await swaggerConfig(app);

  if (enableRateLimit) {
    await app.register(rateLimit, {
      max: 120,
      timeWindow: "1 minute",
    });
  }

  app.register(cors, {
    origin: ENV.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  });
  app.register(fastifyJwt, { secret: ENV.JWT_SECRET });
  app.register(cookie, {
    secret: ENV.COOKIE_SECRET,
  });

  app.register(fastifyOauth2, {
    name: "discordOAuth2",
    credentials: {
      client: {
        id: ENV.DISCORD_CLIENT_ID,
        secret: ENV.DISCORD_CLIENT_SECRET,
      },
      auth: fastifyOauth2.DISCORD_CONFIGURATION,
    },
    startRedirectPath: "/auth/discord/redirect-automatico",
    scope: ["identify", "email", "guilds.join"],
    callbackUri: ENV.DISCORD_REDIRECT_URI,
    generateStateFunction: async function (_request: unknown) {
      return randomUUID();
    },
    checkStateFunction: async (request) => {
      const query = request.query as { state?: string };
      const fullState = query.state;

      if (!fullState) {
        throw new Error("Parâmetro 'state' ausente na requisição de callback.");
      }
      const state = fullState.substring(0, 36);

      try {
        const authState = await getAuthStateFunction(state);

        (request as unknown as { authState: unknown }).authState = authState;
        return true;
      } catch (error) {
        console.error("Falha na validação do state:", (error as Error).message);
        throw new Error("Invalid state: Sessão de vínculo expirada ou inválida.");
      }
    },
  });

  fp(app);
  app.decorate("authenticate", async (request: any, reply: any) => {
    try {
      const authHeader = request.headers.authorization;
      console.log("Auth Header:", authHeader);
      if (!authHeader) {
        return reply.status(401).send({ message: "Token ausente" });
      }

      const token = authHeader.split(" ")[1];
      const decoded = await app.jwt.verify<Payload>(token);

      request.user = {
        id: decoded.id,
        email: decoded.email,
        name: decoded.name,
      };
    } catch (err) {
      console.log("Erro", err);
      return reply.status(401).send({ message: "Token inválido ou ausente" });
    }
  });

  if (demoMode) {
    // Bloqueia mutações destrutivas/externas antes mesmo de validar body/auth
    app.addHook("onRequest", async (request, reply) => {
      if (isDemoBlockedRequest(request.method, request.url)) {
        return reply.status(403).send({
          message: "Esta ação está desabilitada no modo demonstração.",
          code: 403,
        });
      }
    });

    // Lazy reset no login demo + teto seguro de registros para vendas/despesas
    app.addHook("preHandler", async (request, reply) => {
      const pathname = request.url.split("?")[0]?.replace(/\/+$/, "") || "/";

      if (request.method === "POST" && pathname === "/login") {
        const body = request.body as { email?: string } | undefined;
        if (body?.email?.toLowerCase() === ENV.DEMO_ADMIN_EMAIL.toLowerCase()) {
          await ensureDemoDataReady();
        }
        return;
      }

      if (
        request.method === "POST" &&
        (pathname === "/expenses/create_expense" || pathname === "/sales/create_sale")
      ) {
        let userId = (request.user as { id?: string } | undefined)?.id;
        if (!userId && request.headers.authorization) {
          try {
            const token = request.headers.authorization.split(" ")[1];
            if (token) {
              const decoded = await app.jwt.verify<Payload>(token);
              userId = decoded.id;
            }
          } catch {
            return;
          }
        }
        if (!userId) {
          return;
        }

        if (pathname === "/expenses/create_expense") {
          const count = await prisma.expense.count({ where: { created_by: userId } });
          if (count >= demoMaxRecords) {
            return reply.status(400).send({
              message: `Limite de ${demoMaxRecords} despesas do modo demonstração atingido. Clique em "Restaurar dados" para limpar o ambiente.`,
              code: 400,
            });
          }
        }

        if (pathname === "/sales/create_sale") {
          const count = await prisma.sale.count({ where: { created_by: userId } });
          if (count >= demoMaxRecords) {
            return reply.status(400).send({
              message: `Limite de ${demoMaxRecords} vendas do modo demonstração atingido. Clique em "Restaurar dados" para limpar o ambiente.`,
              code: 400,
            });
          }
        }
      }
    });
  }

  app.register(demoRoutes, { demoMode, demoMaxRecords });
  app.register(createUserRoute, { prefix: "/users" });
  app.register(deleteUserRoute, { prefix: "/users" });
  app.register(readUserProfileRoute, { prefix: "/users" });
  app.register(updateUserProfileRoute, { prefix: "/users" });
  app.register(authLogoutRoute);
  app.register(authRefreshRoute);
  app.register(authLoginRoute);
  app.register(updateUserEmailNotificationRoute, { prefix: "/users" });
  app.register(updateUserDiscordNotificationRoute, { prefix: "/users" });
  app.register(updateUserPasswordRoute, { prefix: "/users" });
  app.register(updateUserTwoFactorAuthRoute, { prefix: "/users" });
  app.register(twoFactorVerifyRoute, { prefix: "/2fa" });
  app.register(resendTwoFactor, { prefix: "/2fa" });
  app.register(verifyPasswordRoute, { prefix: "/auth" });
  app.register(verifyEmailRoute, { prefix: "/auth" });
  app.register(resetPasswordRoute, { prefix: "/users" });
  app.register(createSaleRoute, { prefix: "/sales" });
  app.register(updateSaleRoute, { prefix: "/sales" });
  app.register(readAllSalesRoute, { prefix: "/sales" });
  app.register(deleteSaleRoute, { prefix: "/sales" });
  app.register(readFilteredSalesRoute, { prefix: "/sales" });
  app.register(readDateFilteredSalesRoute, { prefix: "/sales" });
  app.register(getSalesChartsDataRoute, { prefix: "/sales" });
  app.register(getSalesKPIsRoute, { prefix: "/sales" });
  app.register(createExpenseRoute, { prefix: "/expenses" });
  app.register(readFilteredExpensesRoute, { prefix: "/expenses" });
  app.register(deleteExpenseRoute, { prefix: "/expenses" });
  app.register(updateExpenseRoute, { prefix: "/expenses" });
  app.register(getExpensesChartsDataRoute, { prefix: "/expenses" });
  app.register(getExpensesKPIsRoute, { prefix: "/expenses" });
  app.register(getOverviewKPIsRoute, { prefix: "/overview" });
  app.register(getOverviewChartsDataRoute, { prefix: "/overview" });
  app.register(authLinkDiscordRoute, { prefix: "/auth" });
  app.register(AuthCallbackDiscordRoute, { prefix: "/auth" });
  app.register(authUnlinkDiscordRoute, { prefix: "/auth" });
  app.register(getDiscordLinkedRoute, { prefix: "/auth" });

  if (hasStaticFrontend && resolvedStaticDir) {
    await app.register(fastifyStatic, {
      root: resolvedStaticDir,
      prefix: "/",
      wildcard: false,
    });

    app.setNotFoundHandler(async (request, reply) => {
      const pathname = request.url.split("?")[0] || "/";
      const acceptsHtml = request.headers.accept?.includes("text/html");
      const isApiPath = API_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix));

      if (request.method === "GET" && acceptsHtml && !isApiPath) {
        return reply.sendFile("index.html");
      }

      return reply.status(404).send({
        message: `Route ${request.method}:${request.url} not found`,
      });
    });
  } else {
    app.get("/", { preHandler: [app.authenticate] }, async (_request, _reply) => {
      return "Codi Cash API rodando! Acesse /docs para a documentação.";
    });
  }

  return app;
}

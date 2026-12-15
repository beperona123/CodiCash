import type { FastifyInstance } from "fastify";
import { ENV } from "../../config/env";
import { ensureDemoDataReady, getLastDemoResetAt } from "../../services/demo-service";

export interface DemoRoutesOptions {
  demoMode: boolean;
  demoMaxRecords: number;
}

export async function demoRoutes(app: FastifyInstance, options: DemoRoutesOptions) {
  const { demoMode, demoMaxRecords } = options;

  app.get(
    "/health",
    {
      schema: {
        tags: ["Sistema"],
        summary: "Healthcheck público da API.",
        description: "Endpoint usado pelo Railway e monitoramento para verificar disponibilidade.",
        security: [],
        response: {
          200: {
            type: "object",
            properties: {
              status: { type: "string", example: "ok" },
              mode: { type: "string", enum: ["standard", "demo"] },
              demoMode: { type: "boolean" },
              timestamp: { type: "string", format: "date-time" },
            },
            required: ["status", "mode", "demoMode", "timestamp"],
          },
        },
      },
    },
    async (_request, reply) => {
      return reply.status(200).send({
        status: "ok",
        mode: demoMode ? "demo" : "standard",
        demoMode,
        timestamp: new Date().toISOString(),
      });
    },
  );

  app.get(
    "/demo/status",
    {
      schema: {
        tags: ["Sistema"],
        summary: "Retorna informações sobre o ambiente de demonstração.",
        security: [],
      },
    },
    async (_request, reply) => {
      if (!demoMode) {
        return reply.status(200).send({
          demoMode: false,
        });
      }

      return reply.status(200).send({
        demoMode: true,
        demoCredentials: {
          email: ENV.DEMO_ADMIN_EMAIL,
          password: ENV.DEMO_ADMIN_PASSWORD,
        },
        resetIntervalHours: ENV.DEMO_RESET_TTL_HOURS,
        maxRecords: demoMaxRecords,
        lastResetAt: getLastDemoResetAt(),
      });
    },
  );

  app.post(
    "/demo/reset",
    {
      preHandler: [app.authenticate],
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
        },
      },
      schema: {
        tags: ["Sistema"],
        summary: "Restaura os dados fictícios da demonstração sob demanda.",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_request, reply) => {
      if (!demoMode) {
        return reply.status(403).send({
          message: "Reset de demonstração disponível apenas quando DEMO_MODE=true.",
        });
      }

      const result = await ensureDemoDataReady({ forceReset: true });
      return reply.status(200).send({
        message: "Dados de demonstração restaurados com sucesso.",
        salesCount: result.salesCount,
        expensesCount: result.expensesCount,
        lastResetAt: result.lastResetAt,
      });
    },
  );
}

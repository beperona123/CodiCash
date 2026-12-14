import type { FastifyInstance } from "fastify";
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUi from "@fastify/swagger-ui";
import { ENV } from "./env";

export async function swaggerConfig(app: FastifyInstance) {
  // Registro do Swagger (documentação da API)

  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: "Codi Cash API",
        description: "Documentação da API do projeto Codi Cash",
        version: "1.0.0",
      },
      servers: [
        {
          url: ENV.API_URL,
          description: ENV.NODE_ENV === "production" ? "Servidor de produção" : "Servidor local",
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  });

  await app.register(fastifySwaggerUi, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "none",
      deepLinking: false,
    },
  });
}

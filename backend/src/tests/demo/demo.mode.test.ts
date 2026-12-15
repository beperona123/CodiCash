import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import supertest from "supertest";
import { createApp } from "../../app.ts";
import { ENV } from "../../config/env.ts";
import { prisma } from "../../lib/prisma.ts";
import { deleteUserFunction } from "../../functions/users/delete-user-function.ts";

describe("Healthcheck, Modo Demo e Single-Service SPA", () => {
  describe("Modo padrão (demoMode = false)", () => {
    let app: FastifyInstance;
    let client: supertest.Agent;

    beforeAll(async () => {
      app = await createApp({ demoMode: false });
      await app.ready();
      client = supertest(app.server);
    });

    afterAll(async () => {
      await app.close();
    });

    it("1. GET /health deve ser público e retornar status ok em modo standard", async () => {
      const res = await client.get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("ok");
      expect(res.body.mode).toBe("standard");
      expect(res.body.demoMode).toBe(false);
      expect(typeof res.body.timestamp).toBe("string");
    });

    it("2. GET /demo/status deve informar demoMode=false sem expor credenciais", async () => {
      const res = await client.get("/demo/status");
      expect(res.statusCode).toBe(200);
      expect(res.body.demoMode).toBe(false);
      expect(res.body.demoCredentials).toBeUndefined();
    });
  });

  describe("Modo demonstração (demoMode = true)", () => {
    let app: FastifyInstance;
    let client: supertest.Agent;
    let accessToken: string;

    beforeAll(async () => {
      app = await createApp({ demoMode: true, demoMaxRecords: 26 });
      await app.ready();
      client = supertest(app.server);
    });

    afterAll(async () => {
      for (const email of [ENV.DEMO_ADMIN_EMAIL, "spam@example.com"]) {
        const user = await prisma.user.findUnique({ where: { email } });
        if (user) {
          await deleteUserFunction(user.id);
        }
      }
      await app.close();
    });

    it("1. GET /health deve indicar mode=demo e demoMode=true", async () => {
      const res = await client.get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("ok");
      expect(res.body.mode).toBe("demo");
      expect(res.body.demoMode).toBe(true);
    });

    it("2. GET /demo/status deve expor credenciais demo e políticas de reset", async () => {
      const res = await client.get("/demo/status");
      expect(res.statusCode).toBe(200);
      expect(res.body.demoMode).toBe(true);
      expect(res.body.demoCredentials).toEqual({
        email: ENV.DEMO_ADMIN_EMAIL,
        password: ENV.DEMO_ADMIN_PASSWORD,
      });
      expect(res.body.resetIntervalHours).toBe(ENV.DEMO_RESET_TTL_HOURS);
    });

    it("3. POST /login com credenciais demo deve criar/popular conta demo automaticamente", async () => {
      const res = await client.post("/login").send({
        email: ENV.DEMO_ADMIN_EMAIL,
        password: ENV.DEMO_ADMIN_PASSWORD,
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      accessToken = res.body.accessToken;

      const demoUser = await prisma.user.findUnique({
        where: { email: ENV.DEMO_ADMIN_EMAIL },
      });
      expect(demoUser).not.toBeNull();

      const [salesCount, expensesCount] = await Promise.all([
        prisma.sale.count({ where: { created_by: demoUser!.id } }),
        prisma.expense.count({ where: { created_by: demoUser!.id } }),
      ]);
      expect(salesCount).toBe(24);
      expect(expensesCount).toBe(24);
    });

    it("4. Deve bloquear rotas sensíveis com 403 no modo demo", async () => {
      const blockedRequests = [
        client.post("/users/create_user").send({
          fullName: "Spam User",
          email: "spam@example.com",
          password: "Password123",
        }),
        client
          .delete("/users/delete_current_user")
          .set({ authorization: `Bearer ${accessToken}` }),
        client
          .patch("/users/update_profile")
          .set({ authorization: `Bearer ${accessToken}` })
          .send({ fullName: "Hack", email: "hack@example.com" }),
        client
          .patch("/users/update_password")
          .set({ authorization: `Bearer ${accessToken}` })
          .send({ password: "NewPassword123" }),
        client
          .patch("/users/update_two_factor_auth")
          .set({ authorization: `Bearer ${accessToken}` }),
        client
          .patch("/users/update_email_notification")
          .set({ authorization: `Bearer ${accessToken}` }),
        client
          .patch("/users/update_discord_notification")
          .set({ authorization: `Bearer ${accessToken}` }),
        client.post("/auth/verify_email").send({ email: ENV.DEMO_ADMIN_EMAIL }),
        client
          .get("/auth/discord/link")
          .set({ authorization: `Bearer ${accessToken}` }),
      ];

      const responses = await Promise.all(blockedRequests);
      for (const res of responses) {
        expect(res.statusCode).toBe(403);
        expect(res.body.message).toMatch(/demonstração/i);
      }
    });

    it("5. Deve permitir CRUD de despesas até o limite configurado e bloquear acima do limite", async () => {
      const baseExpense = {
        date: "15/06/2025",
        description: "Despesa Demo Extra",
        category: "Fixa",
        value: 150,
        status: "Pago",
      };

      const first = await client
        .post("/expenses/create_expense")
        .set({ authorization: `Bearer ${accessToken}` })
        .send(baseExpense);
      expect(first.statusCode).toBe(201);

      const second = await client
        .post("/expenses/create_expense")
        .set({ authorization: `Bearer ${accessToken}` })
        .send({ ...baseExpense, description: "Despesa Demo Extra 2" });
      expect(second.statusCode).toBe(201);

      const overLimit = await client
        .post("/expenses/create_expense")
        .set({ authorization: `Bearer ${accessToken}` })
        .send({ ...baseExpense, description: "Acima do limite" });
      expect(overLimit.statusCode).toBe(400);
      expect(overLimit.body.message).toMatch(/limite/i);
    });

    it("6. POST /demo/reset autenticado deve restaurar o seed limpo de 24 vendas e 24 despesas", async () => {
      const res = await client
        .post("/demo/reset")
        .set({ authorization: `Bearer ${accessToken}` });

      expect(res.statusCode).toBe(200);
      expect(res.body.salesCount).toBe(24);
      expect(res.body.expensesCount).toBe(24);
      expect(typeof res.body.lastResetAt).toBe("string");
    });
  });

  describe("Single-Service SPA Hosting (staticDir)", () => {
    let app: FastifyInstance;
    let client: supertest.Agent;
    let tempStaticDir: string;

    beforeAll(async () => {
      tempStaticDir = mkdtempSync(join(tmpdir(), "codicash-spa-"));
      writeFileSync(
        join(tempStaticDir, "index.html"),
        "<!doctype html><html><body><div id=\"root\">CodiCash SPA</div></body></html>",
      );

      app = await createApp({ demoMode: true, staticDir: tempStaticDir });
      await app.ready();
      client = supertest(app.server);
    });

    afterAll(async () => {
      await app.close();
      rmSync(tempStaticDir, { recursive: true, force: true });
    });

    it("1. Deve servir index.html em / e em rotas SPA (/signin, /sales, /expenses)", async () => {
      for (const path of ["/", "/signin", "/sales", "/expenses", "/settings"]) {
        const res = await client.get(path).set("Accept", "text/html");
        expect(res.statusCode).toBe(200);
        expect(res.text).toContain("CodiCash SPA");
      }
    });

    it("2. Rotas de API continuam respondendo JSON mesmo com SPA ativo", async () => {
      const healthRes = await client.get("/health");
      expect(healthRes.statusCode).toBe(200);
      expect(healthRes.body.status).toBe("ok");

      const apiAuthRes = await client.get("/expenses/read_filtered_expenses");
      expect(apiAuthRes.statusCode).toBe(401);
    });
  });
});

import { it, expect, beforeAll, afterAll, describe } from "vitest";
import type { FastifyInstance } from "fastify";
import supertest from "supertest";
import { createApp } from "../../app.ts";
import { createTestUser } from "../../functions/users/create-test-user-function.ts";
import { deleteUserFunction } from "../../functions/users/delete-user-function.ts";
import { prisma } from "../../lib/prisma.ts";

let appInstance: FastifyInstance;
let requestClient: supertest.Agent;
let accessToken: string;
let testUserId: string;

const INITIAL_PASSWORD = "ExpenseAnalyticsPassword123";
const MOCKED_USER = {
  fullName: "Expense Analytics User",
  email: "expense.analytics.test@codicash.com",
  password: INITIAL_PASSWORD,
};

beforeAll(async () => {
  appInstance = await createApp();
  await appInstance.ready();
  requestClient = supertest(appInstance.server);

  const user = await createTestUser(MOCKED_USER);
  testUserId = user.id;

  const loginResponse = await requestClient.post("/login").send({
    email: MOCKED_USER.email,
    password: INITIAL_PASSWORD,
  });

  expect(loginResponse.statusCode).toBe(200);
  accessToken = loginResponse.body.accessToken;

  await prisma.expense.createMany({
    data: [
      {
        due_date: new Date("2025-01-15T12:00:00.000Z"),
        description: "Aluguel Janeiro",
        category: "fixa",
        value: 2000,
        status: "pago",
        created_by: testUserId,
      },
      {
        due_date: new Date("2025-02-15T12:00:00.000Z"),
        description: "Marketing Fevereiro",
        category: "variavel",
        value: 800,
        status: "pendente",
        created_by: testUserId,
      },
      {
        due_date: new Date("2025-02-20T12:00:00.000Z"),
        description: "Energia Fevereiro",
        category: "fixa",
        value: 400,
        status: "pendente",
        created_by: testUserId,
      },
    ],
  });
});

afterAll(async () => {
  await prisma.expense.deleteMany({ where: { created_by: testUserId } });
  await deleteUserFunction(testUserId);
  await appInstance.close();
});

describe("GET /expenses/get_kpis e /expenses/get_charts - Analytics de Despesas", () => {
  it("1. Deve retornar KPIs agregados corretamente", async () => {
    const response = await requestClient
      .get("/expenses/get_kpis")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expensesStats).toEqual({
      totalExpenses: 3200,
      fixedExpenses: 2400,
      variableExpenses: 800,
      pendingExpenses: 1200,
    });
  });

  it("2. Deve retornar KPIs filtrados por período", async () => {
    const response = await requestClient
      .get("/expenses/get_kpis?from=2025-02-01&to=2025-02-28")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expensesStats).toEqual({
      totalExpenses: 1200,
      fixedExpenses: 400,
      variableExpenses: 800,
      pendingExpenses: 1200,
    });
  });

  it("3. Deve retornar dados de gráficos agrupados por categoria e mês", async () => {
    const response = await requestClient
      .get("/expenses/get_charts")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.barChartData).toEqual([{ fixas: 2400, variaveis: 800 }]);
    expect(response.body.pieChartData).toEqual([{ fixas: 2400, variaveis: 800 }]);
    expect(response.body.growthChartData).toEqual([
      { month: "Jan 2025", totalExpenses: 2000 },
      { month: "Fev 2025", totalExpenses: 1200 },
    ]);
  });

  it("4. Deve retornar 400 Bad Request para datas inválidas em get_kpis e get_charts", async () => {
    const kpisRes = await requestClient
      .get("/expenses/get_kpis?from=data-invalida")
      .set({ authorization: `Bearer ${accessToken}` });
    expect(kpisRes.statusCode).toBe(400);

    const chartsRes = await requestClient
      .get("/expenses/get_charts?to=data-invalida")
      .set({ authorization: `Bearer ${accessToken}` });
    expect(chartsRes.statusCode).toBe(400);
  });

  it("5. Deve retornar 401 Unauthorized sem token de autenticação", async () => {
    const kpisRes = await requestClient.get("/expenses/get_kpis");
    expect(kpisRes.statusCode).toBe(401);

    const chartsRes = await requestClient.get("/expenses/get_charts");
    expect(chartsRes.statusCode).toBe(401);
  });
});

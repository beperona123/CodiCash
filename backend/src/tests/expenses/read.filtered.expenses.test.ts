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
let otherUserId: string;

const INITIAL_PASSWORD = "ExpenseFilterPassword123";
const MOCKED_USER = {
  fullName: "Expense Filter User",
  email: "expense.filter.test@codicash.com",
  password: INITIAL_PASSWORD,
};
const OTHER_USER = {
  fullName: "Other Expense User",
  email: "expense.other.test@codicash.com",
  password: INITIAL_PASSWORD,
};

beforeAll(async () => {
  appInstance = await createApp();
  await appInstance.ready();
  requestClient = supertest(appInstance.server);

  const user = await createTestUser(MOCKED_USER);
  testUserId = user.id;

  const otherUser = await createTestUser(OTHER_USER);
  otherUserId = otherUser.id;

  const loginResponse = await requestClient.post("/login").send({
    email: MOCKED_USER.email,
    password: INITIAL_PASSWORD,
  });

  expect(loginResponse.statusCode).toBe(200);
  accessToken = loginResponse.body.accessToken;

  await prisma.expense.createMany({
    data: [
      {
        due_date: new Date("2025-01-10T00:00:00.000Z"),
        description: "Aluguel Escritorio",
        category: "fixa",
        value: 3000,
        status: "pago",
        created_by: testUserId,
      },
      {
        due_date: new Date("2025-02-15T00:00:00.000Z"),
        description: "Campanha Google Ads",
        category: "variavel",
        value: 1200,
        status: "pendente",
        created_by: testUserId,
      },
      {
        due_date: new Date("2025-03-20T00:00:00.000Z"),
        description: "Internet Fibra",
        category: "fixa",
        value: 250,
        status: "pendente",
        created_by: testUserId,
      },
      {
        due_date: new Date("2025-02-10T00:00:00.000Z"),
        description: "Despesa de Outro Usuario",
        category: "fixa",
        value: 999,
        status: "pago",
        created_by: otherUserId,
      },
    ],
  });
});

afterAll(async () => {
  await prisma.expense.deleteMany({ where: { created_by: { in: [testUserId, otherUserId] } } });
  await deleteUserFunction(testUserId);
  await deleteUserFunction(otherUserId);
  await appInstance.close();
});

describe("GET /expenses/read_filtered_expenses - Listagem e Filtros de Despesas", () => {
  it("1. Deve listar apenas as despesas do usuário autenticado com paginação", async () => {
    const response = await requestClient
      .get("/expenses/read_filtered_expenses?page=1&limit=2")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expenses).toHaveLength(2);
    expect(response.body.pagination).toEqual({
      currentPage: 1,
      totalPages: 2,
      totalItems: 3,
      limit: 2,
    });
    expect(response.body.expenses.every((e: { created_by: string }) => e.created_by === testUserId)).toBe(true);
  });

  it("2. Deve filtrar despesas por categoria e status", async () => {
    const response = await requestClient
      .get("/expenses/read_filtered_expenses?category=fixa&status=pendente")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expenses).toHaveLength(1);
    expect(response.body.expenses[0].description).toBe("Internet Fibra");
  });

  it("3. Deve buscar despesas por texto na descrição (case-insensitive)", async () => {
    const response = await requestClient
      .get("/expenses/read_filtered_expenses?search=google")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expenses).toHaveLength(1);
    expect(response.body.expenses[0].description).toBe("Campanha Google Ads");
  });

  it("4. Deve filtrar despesas por intervalo de datas (from e to)", async () => {
    const response = await requestClient
      .get("/expenses/read_filtered_expenses?from=2025-02-01&to=2025-02-28")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(200);
    expect(response.body.expenses).toHaveLength(1);
    expect(response.body.expenses[0].description).toBe("Campanha Google Ads");
  });

  it("5. Deve retornar 400 Bad Request para parâmetros de query inválidos", async () => {
    const response = await requestClient
      .get("/expenses/read_filtered_expenses?category=invalida")
      .set({ authorization: `Bearer ${accessToken}` });

    expect(response.statusCode).toBe(400);
  });

  it("6. Deve retornar 401 Unauthorized sem token de autenticação", async () => {
    const response = await requestClient.get("/expenses/read_filtered_expenses");

    expect(response.statusCode).toBe(401);
  });
});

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

const INITIAL_PASSWORD = "ExpensePassword123";
const MOCKED_USER = {
  fullName: "Expense Creator User",
  email: "expense.creator.test@codicash.com",
  password: INITIAL_PASSWORD,
};

const VALID_EXPENSE_DATA = {
  date: "15/06/2025",
  description: "Aluguel da sede",
  category: "Fixa",
  value: 2500.5,
  status: "Pendente",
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
});

afterAll(async () => {
  await prisma.expense.deleteMany({ where: { created_by: testUserId } });
  await deleteUserFunction(testUserId);
  await appInstance.close();
});

describe("POST /expenses/create_expense - Criação de Despesa", () => {
  it("1. Deve criar uma despesa com sucesso e retornar status 201", async () => {
    const response = await requestClient
      .post("/expenses/create_expense")
      .set({ authorization: `Bearer ${accessToken}` })
      .send(VALID_EXPENSE_DATA);

    expect(response.statusCode).toBe(201);
    expect(response.body.message).toBe("Despesa criada com sucesso");
    expect(response.body.createdExpense).toBeDefined();
    expect(response.body.createdExpense.description).toBe(VALID_EXPENSE_DATA.description);
    expect(response.body.createdExpense.category).toBe("fixa");
    expect(response.body.createdExpense.status).toBe("pendente");
    expect(Number(response.body.createdExpense.value)).toBeCloseTo(VALID_EXPENSE_DATA.value, 2);

    const expenseInDb = await prisma.expense.findUnique({
      where: { id: response.body.createdExpense.id },
    });
    expect(expenseInDb).not.toBeNull();
    expect(expenseInDb?.created_by).toBe(testUserId);
    expect(expenseInDb?.description).toBe(VALID_EXPENSE_DATA.description);
  });

  it("2. Deve retornar 400 Bad Request para categoria inválida", async () => {
    const response = await requestClient
      .post("/expenses/create_expense")
      .set({ authorization: `Bearer ${accessToken}` })
      .send({
        ...VALID_EXPENSE_DATA,
        category: "Inexistente",
      });

    expect(response.statusCode).toBe(400);
  });

  it("3. Deve retornar 400 Bad Request quando o valor for menor que 1", async () => {
    const response = await requestClient
      .post("/expenses/create_expense")
      .set({ authorization: `Bearer ${accessToken}` })
      .send({
        ...VALID_EXPENSE_DATA,
        value: 0,
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Dados de entrada em formato inválido");
  });

  it("4. Deve retornar 400 Bad Request quando a descrição exceder 50 caracteres", async () => {
    const response = await requestClient
      .post("/expenses/create_expense")
      .set({ authorization: `Bearer ${accessToken}` })
      .send({
        ...VALID_EXPENSE_DATA,
        description: "a".repeat(51),
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Dados de entrada em formato inválido");
  });

  it("5. Deve retornar 401 Unauthorized sem token de autenticação", async () => {
    const response = await requestClient.post("/expenses/create_expense").send(VALID_EXPENSE_DATA);

    expect(response.statusCode).toBe(401);
  });
});

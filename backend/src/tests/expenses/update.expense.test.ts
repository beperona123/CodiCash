import { it, expect, beforeAll, afterAll, describe } from "vitest";
import type { FastifyInstance } from "fastify";
import supertest from "supertest";
import { randomUUID } from "crypto";
import { createApp } from "../../app.ts";
import { createTestUser } from "../../functions/users/create-test-user-function.ts";
import { deleteUserFunction } from "../../functions/users/delete-user-function.ts";
import { prisma } from "../../lib/prisma.ts";

let appInstance: FastifyInstance;
let requestClient: supertest.Agent;
let accessToken: string;
let testUserId: string;
let expenseId: string;

const INITIAL_PASSWORD = "ExpenseUpdatePassword123";
const MOCKED_USER = {
  fullName: "Expense Update User",
  email: "expense.update.test@codicash.com",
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

  const expense = await prisma.expense.create({
    data: {
      due_date: new Date("2025-04-10T00:00:00.000Z"),
      description: "Despesa Original",
      category: "fixa",
      value: 500,
      status: "pendente",
      created_by: testUserId,
    },
  });
  expenseId = expense.id;
});

afterAll(async () => {
  await prisma.expense.deleteMany({ where: { created_by: testUserId } });
  await deleteUserFunction(testUserId);
  await appInstance.close();
});

describe("PUT /expenses/:id - Atualização de Despesa", () => {
  it("1. Deve atualizar uma despesa existente e persistir no banco", async () => {
    const payload = {
      date: "20/05/2025",
      description: "Despesa Atualizada",
      category: "Variavel",
      value: 750.25,
      status: "Pago",
    };

    const response = await requestClient
      .put(`/expenses/${expenseId}`)
      .set({ authorization: `Bearer ${accessToken}` })
      .send(payload);

    expect(response.statusCode).toBe(200);
    expect(response.body.message).toBe("Despesa atualizada com sucesso");

    const updatedInDb = await prisma.expense.findUnique({ where: { id: expenseId } });
    expect(updatedInDb?.description).toBe("Despesa Atualizada");
    expect(updatedInDb?.category).toBe("variavel");
    expect(updatedInDb?.status).toBe("pago");
    expect(Number(updatedInDb?.value)).toBeCloseTo(750.25, 2);
  });

  it("2. Deve retornar 400 Bad Request para payload inválido", async () => {
    const response = await requestClient
      .put(`/expenses/${expenseId}`)
      .set({ authorization: `Bearer ${accessToken}` })
      .send({
        date: "20/05/2025",
        description: "",
        category: "Fixa",
        value: -10,
        status: "Pago",
      });

    expect(response.statusCode).toBe(400);
  });

  it("3. Deve retornar 404 Not Found quando a despesa não existir", async () => {
    const response = await requestClient
      .put(`/expenses/${randomUUID()}`)
      .set({ authorization: `Bearer ${accessToken}` })
      .send({
        date: "20/05/2025",
        description: "Inexistente",
        category: "Fixa",
        value: 100,
        status: "Pago",
      });

    expect(response.statusCode).toBe(404);
  });

  it("4. Deve retornar 401 Unauthorized sem token de autenticação", async () => {
    const response = await requestClient.put(`/expenses/${expenseId}`).send({
      date: "20/05/2025",
      description: "Sem Auth",
      category: "Fixa",
      value: 100,
      status: "Pago",
    });

    expect(response.statusCode).toBe(401);
  });
});

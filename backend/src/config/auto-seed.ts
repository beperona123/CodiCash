import { prisma } from "../lib/prisma";
import { subMonths } from "date-fns";
import { AppError } from "../utils/app-error";
import { createTestUser } from "../functions/users/create-test-user-function";
import { createTestSaleFunction } from "../functions/sales/create-test-sale-function";
import { createTestExpenseFunction } from "../functions/expenses/create-test-expense-function";

async function main() {
  try {
    const salesCount = await prisma.sale.count();
    const expensesCount = await prisma.expense.count();

    const testUser = await createTestUser();

    if (salesCount > 0 && expensesCount > 0) {
      return;
    }

    const salesToCreate = [];
    const expensesToCreate = [];

    for (let i = 0; i < 24; i++) {
      const date = subMonths(new Date(), i);

      // Sale fake
      const sale = await createTestSaleFunction(testUser.id, date);
      const expense = await createTestExpenseFunction(testUser.id, date);

      salesToCreate.push(sale);

      // Expense fake
      expensesToCreate.push(expense);
    }

    if (salesCount === 0) {
      await prisma.sale.createMany({ data: salesToCreate });
    }

    if (expensesCount === 0) {
      await prisma.expense.createMany({ data: expensesToCreate });
    }

    console.log("✨ Seeding concluído.");
  } catch {
    throw new AppError("Erro ao fazer seeding de dados", 400);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

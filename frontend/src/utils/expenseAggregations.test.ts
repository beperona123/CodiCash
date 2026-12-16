import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Expense } from "../types/types";
import {
  filterExpensesByTime,
  getExpensesGrowthData,
  getExpensesTypesData,
} from "./expenseAggregations";

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 1,
    date: "2026-06-10",
    description: "Servidor",
    createdAt: "2026-06-10T12:00:00Z",
    category: "Fixa",
    value: 100,
    status: "Pago",
    ...overrides,
  };
}

describe("expenseAggregations", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retorna array vazio para entrada undefined", () => {
    expect(filterExpensesByTime(undefined, "all")).toEqual([]);
  });

  it("filtra despesas por periodo thisMonth (incluindo dia 1) e custom", () => {
    const expenses = [
      makeExpense({ id: 1, date: "2026-06-01", value: 120 }),
      makeExpense({ id: 2, date: "2026-06-10", value: 200 }),
      makeExpense({ id: 3, date: "2026-04-10", value: 150 }),
    ];

    expect(filterExpensesByTime(expenses, "thisMonth").map((e) => e.id)).toEqual([1, 2]);
    expect(
      filterExpensesByTime(expenses, {
        type: "custom",
        startDate: new Date(2026, 3, 1, 0, 0, 0),
        endDate: new Date(2026, 3, 30, 23, 59, 59),
      }).map((e) => e.id),
    ).toEqual([3]);
  });

  it("agrupa crescimento mensal em ordem cronologica incluindo virada de ano", () => {
    const expenses = [
      makeExpense({ id: 1, date: "2026-02-05", value: 300 }),
      makeExpense({ id: 2, date: "2025-12-20", value: 500 }),
      makeExpense({ id: 3, date: "2026-02-18", value: 200 }),
    ];

    expect(getExpensesGrowthData(expenses, "all")).toEqual([
      { month: "Dez 2025", totalExpenses: 500 },
      { month: "Fev 2026", totalExpenses: 500 },
    ]);
  });

  it("soma totais separados por categoria Fixa e Variavel", () => {
    const expenses = [
      makeExpense({ id: 1, category: "Fixa", value: 1200 }),
      makeExpense({ id: 2, category: "Variavel", value: 450 }),
      makeExpense({ id: 3, category: "Fixa", value: 300 }),
    ];

    expect(getExpensesTypesData(expenses, "all")).toEqual([{ fixas: 1500, variaveis: 450 }]);
  });
});

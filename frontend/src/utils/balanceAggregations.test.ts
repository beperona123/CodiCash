import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Expense, Sales } from "../types/types";
import { getBalanceData, getBalanceDataGrowth } from "./balanceAggregations";

function makeSale(createdAt: string, totalValue: number): Sales {
  return {
    id: `s-${createdAt}`,
    client_name: "Ana",
    cpf: "52998224725",
    client_phone: "11999999999",
    client_email: "ana@example.com",
    course: "curso fullstack",
    course_type: "online",
    course_value: totalValue,
    discount_value: 0,
    taxes_value: 0,
    commission_value: 0,
    card_fee_value: 0,
    total_value: totalValue,
    created_at: createdAt,
    updated_at: createdAt,
    created_by: "user-1",
  };
}

function makeExpense(date: string, value: number): Expense {
  return {
    id: 1,
    date,
    description: "Aluguel",
    createdAt: `${date}T12:00:00Z`,
    category: "Fixa",
    value,
    status: "Pago",
  };
}

describe("balanceAggregations", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retorna zerado quando vendas ou despesas estao ausentes", () => {
    expect(getBalanceData(undefined, [], "all")).toEqual([{ receitas: 0, despesas: 0 }]);
    expect(getBalanceDataGrowth(undefined, [], "all")).toEqual([]);
  });

  it("calcula receitas e despesas totais respeitando o periodo selecionado", () => {
    const sales = [makeSale("2026-06-10T12:00:00Z", 2500), makeSale("2026-01-10T12:00:00Z", 1000)];
    const expenses = [makeExpense("2026-06-05", 900), makeExpense("2026-01-05", 400)];

    expect(getBalanceData(sales, expenses, "thisMonth")).toEqual([
      { receitas: 2500, despesas: 900 },
    ]);
    expect(getBalanceData(sales, expenses, "all")).toEqual([{ receitas: 3500, despesas: 1300 }]);
  });

  it("combina receitas e despesas por mes em ordem cronologica incluindo mes sem vendas", () => {
    const sales = [makeSale("2026-06-10T12:00:00Z", 2000), makeSale("2026-05-12T12:00:00Z", 1500)];
    const expenses = [
      makeExpense("2026-06-02", 700),
      makeExpense("2026-05-15", 300),
      makeExpense("2026-04-20", 450),
    ];

    expect(getBalanceDataGrowth(sales, expenses, "all")).toEqual([
      { month: "Abr 2026", receitas: 0, despesas: 450 },
      { month: "Mai 2026", receitas: 1500, despesas: 300 },
      { month: "Jun 2026", receitas: 2000, despesas: 700 },
    ]);
  });
});

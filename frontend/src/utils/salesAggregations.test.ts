import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Sales } from "../types/types";
import {
  filterSalesByTime,
  getSalesCoursesData,
  getSalesGrowthData,
  getSalesTypesData,
} from "./salesAggregations";

function makeSale(overrides: Partial<Sales> = {}): Sales {
  return {
    id: "sale-1",
    client_name: "Ana",
    cpf: "52998224725",
    client_phone: "11999999999",
    client_email: "ana@example.com",
    course: "curso fullstack",
    course_type: "online",
    course_value: 1000,
    discount_value: 0,
    taxes_value: 0,
    commission_value: 0,
    card_fee_value: 0,
    total_value: 1000,
    created_at: "2026-06-10T12:00:00Z",
    updated_at: "2026-06-10T12:00:00Z",
    created_by: "user-1",
    ...overrides,
  };
}

describe("salesAggregations", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retorna array vazio para vendas undefined", () => {
    expect(filterSalesByTime(undefined, "thisMonth")).toEqual([]);
  });

  it("filtra vendas por periodo lastWeek e all", () => {
    const sales = [
      makeSale({ id: "recent", created_at: "2026-06-12T12:00:00Z" }),
      makeSale({ id: "old", created_at: "2026-05-01T12:00:00Z" }),
    ];

    expect(filterSalesByTime(sales, "lastWeek").map((s) => s.id)).toEqual(["recent"]);
    expect(filterSalesByTime(sales, "all")).toHaveLength(2);
  });

  it("agrupa crescimento de vendas em ordem cronologica", () => {
    const sales = [
      makeSale({ id: "1", created_at: "2026-03-10T12:00:00Z", total_value: 800 }),
      makeSale({ id: "2", created_at: "2025-11-05T12:00:00Z", total_value: 1200 }),
      makeSale({ id: "3", created_at: "2026-03-22T12:00:00Z", total_value: 400 }),
    ];

    expect(getSalesGrowthData(sales)).toEqual([
      { month: "Nov 2025", totalSales: 1200 },
      { month: "Mar 2026", totalSales: 1200 },
    ]);
  });

  it("separa totais por modalidade presencial e online e agrupa por curso", () => {
    const sales = [
      makeSale({ id: "1", course: "curso fullstack", course_type: "online", total_value: 1000 }),
      makeSale({ id: "2", course: "curso frontend", course_type: "presencial", total_value: 1500 }),
      makeSale({ id: "3", course: "curso fullstack", course_type: "online", total_value: 500 }),
    ];

    expect(getSalesTypesData(sales)).toEqual([{ presencial: 1500, online: 1500 }]);
    expect(getSalesCoursesData(sales)).toEqual([
      { name: "curso fullstack", value: 1500 },
      { name: "curso frontend", value: 1500 },
    ]);
  });
});

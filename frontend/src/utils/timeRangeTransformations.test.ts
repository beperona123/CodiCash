import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convertTimeRangeToParams } from "./timeRangeTransformations";

describe("convertTimeRangeToParams", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retorna intervalo de 7 dias para lastWeek e 3 meses para lastThreeMonths", () => {
    expect(convertTimeRangeToParams("lastWeek")).toEqual({
      from: "2026-06-08",
      to: "2026-06-15",
    });
    expect(convertTimeRangeToParams("lastThreeMonths")).toEqual({
      from: "2026-03-15",
      to: "2026-06-15",
    });
  });

  it("retorna inicio do mes e do ano sem deslocamento de fuso horario", () => {
    expect(convertTimeRangeToParams("thisMonth")).toEqual({
      from: "2026-06-01",
      to: "2026-06-15",
    });
    expect(convertTimeRangeToParams("thisYear")).toEqual({
      from: "2026-01-01",
      to: "2026-06-15",
    });
  });

  it("mantem data local consistente perto da virada de dia UTC", () => {
    vi.setSystemTime(new Date(2026, 5, 30, 23, 30, 0));
    expect(convertTimeRangeToParams("thisMonth")).toEqual({
      from: "2026-06-01",
      to: "2026-06-30",
    });
  });

  it("retorna intervalo customizado formatado em YYYY-MM-DD", () => {
    expect(
      convertTimeRangeToParams({
        type: "custom",
        startDate: new Date(2026, 1, 1, 0, 0, 0),
        endDate: new Date(2026, 1, 28, 23, 59, 0),
      }),
    ).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });

  it("retorna undefined para all ou entrada ausente", () => {
    expect(convertTimeRangeToParams("all")).toEqual({ from: undefined, to: undefined });
    expect(convertTimeRangeToParams(undefined)).toEqual({ from: undefined, to: undefined });
  });
});

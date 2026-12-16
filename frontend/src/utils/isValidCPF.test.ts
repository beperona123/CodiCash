import { describe, it, expect } from "vitest";
import { isValidCPF } from "./isValidCPF";

describe("isValidCPF", () => {
  it("aceita CPFs validos com e sem mascara", () => {
    expect(isValidCPF("52998224725")).toBe(true);
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("11144477735")).toBe(true);
  });

  it("rejeita CPFs com digitos verificadores incorretos", () => {
    expect(isValidCPF("52998224726")).toBe(false);
    expect(isValidCPF("52998224715")).toBe(false);
  });

  it("rejeita sequencias repetidas, tamanho invalido e string vazia", () => {
    expect(isValidCPF("00000000000")).toBe(false);
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(isValidCPF("1234567890")).toBe(false);
    expect(isValidCPF("123456789012")).toBe(false);
    expect(isValidCPF("")).toBe(false);
  });
});

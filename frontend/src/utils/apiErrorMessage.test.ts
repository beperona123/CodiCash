import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { apiErrorMessage } from "./apiErrorMessage";

function axiosErrorWith(status: number, data: unknown) {
  const headers = new AxiosHeaders();
  return new AxiosError("falha", "ERR_BAD_REQUEST", { headers }, null, {
    status,
    statusText: "",
    headers,
    config: { headers },
    data,
  });
}

describe("apiErrorMessage", () => {
  it("usa a mensagem enviada pelo backend", () => {
    const error = axiosErrorWith(400, { message: "Limite de 50 vendas do modo demonstração atingido." });
    expect(apiErrorMessage(error, "Erro genérico")).toBe("Limite de 50 vendas do modo demonstração atingido.");
  });

  it("cai no texto padrão quando o backend não manda mensagem", () => {
    expect(apiErrorMessage(axiosErrorWith(500, ""), "Erro genérico")).toBe("Erro genérico");
    expect(apiErrorMessage(new Error("rede"), "Erro genérico")).toBe("Erro genérico");
  });

  it("não duplica o aviso de sessão expirada que o interceptor já mostra (401)", () => {
    expect(apiErrorMessage(axiosErrorWith(401, { message: "Não autorizado" }), "Erro genérico")).toBeNull();
  });
});

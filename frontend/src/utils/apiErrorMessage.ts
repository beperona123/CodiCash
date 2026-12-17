import { isAxiosError } from "axios";

/**
 * Texto do toast de erro de uma chamada à API: a mensagem do backend quando houver,
 * senão o `fallback`. Retorna `null` em 401 porque o interceptor de `axios-client`
 * já avisa a sessão expirada e redireciona para o login.
 */
export function apiErrorMessage(error: unknown, fallback: string): string | null {
  if (!isAxiosError<{ message?: string }>(error)) return fallback;
  if (error.response?.status === 401) return null;
  return error.response?.data?.message || fallback;
}

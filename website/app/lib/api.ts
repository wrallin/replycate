import { treaty } from "@elysiajs/eden";
import type { App } from "@allied-chatting/backend";

export const api = () => treaty<App>(window.location.origin).api;

export type Project = { id: number; name: string };
export type Chat = { id: number; title: string; projectId: number | null; createdAt: string | Date };

export function errorText(error: unknown) {
  if (error instanceof Error && !/failed to fetch|networkerror|load failed/i.test(error.message)) return error.message;
  return "Не удалось связаться с сервером. Попробуйте ещё раз.";
}

export function unwrap<T>(result: { data: T; error: null } | { data: null; error: { status: unknown; value: unknown } }): T {
  if (!result.error) return result.data;
  const { value, status } = result.error;
  if (value && typeof value === "object") {
    if ("error" in value && typeof value.error === "string") throw new Error(value.error);
    if ("detail" in value && typeof value.detail === "string") throw new Error(value.detail);
  }
  if (status === 422) throw new Error("Проверьте введённые данные.");
  throw new Error("Не удалось выполнить запрос. Попробуйте ещё раз.");
}

import { Elysia } from "elysia";
import { container } from "../../infra/container.ts";
import { AuthService } from "./auth.service.ts";

const authService = container.get(AuthService);

export function getBearerToken(authorization: string | undefined) {
  return /^Bearer +([^\s]+)$/i.exec(authorization ?? "")?.[1];
}

export function getSessionToken(cookieValue: unknown, authorization: string | undefined) {
  if (authorization) return getBearerToken(authorization);
  if (typeof cookieValue === "string") return cookieValue;
}

export const requireAuth = new Elysia({ name: "auth.middleware" })
  .resolve({ as: "scoped" }, ({ cookie, headers, set }) => {
    set.headers["cache-control"] = "no-store";
    const token = getSessionToken(cookie.allied_session.value, headers.authorization);
    return { userId: authService.validateToken(token) };
  });

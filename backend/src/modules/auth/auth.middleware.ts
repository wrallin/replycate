import { Elysia } from "elysia";
import { authService } from "./auth.service.ts";

export function getSessionToken(cookieValue: unknown, authorization: string | undefined) {
  if (authorization) return /^Bearer +([^\s]+)$/i.exec(authorization)?.[1];
  if (typeof cookieValue === "string") return cookieValue;
}

export const requireAuth = new Elysia({ name: "auth.middleware" })
  .resolve({ as: "scoped" }, ({ cookie, headers, set }) => {
    set.headers["cache-control"] = "no-store";
    const token = getSessionToken(cookie.allied_session.value, headers.authorization);
    return { userId: authService.validateToken(token) };
  });

export const requireAPIKey = new Elysia({name: "api-key.middleware"}).resolve({as: "scoped"}, ({headers, set}) => {
})
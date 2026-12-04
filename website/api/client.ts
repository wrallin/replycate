import { treaty } from "@elysiajs/eden";
import type { App } from "@allied-chatting/backend";

const baseUrl = typeof window === "undefined"
  ? process.env.API_URL ?? "http://localhost:3002"
  : window.location.origin;

export const api = treaty<App>(baseUrl, {
  onResponse(response) {
    if (response.status === 401 && typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.replace("/login");
    }
  },
}).api;

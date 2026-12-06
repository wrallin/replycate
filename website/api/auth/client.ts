import { api } from "../client";

export function authenticate(mode: "login" | "register", credentials: Parameters<typeof api.login.post>[0]) {
  return mode === "register" ? api.register.post(credentials) : api.login.post(credentials);
}

export function logout() {
  return api.logout.post();
}

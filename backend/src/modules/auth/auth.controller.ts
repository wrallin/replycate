import { Elysia, status } from "elysia";
import { container } from "../../infra/container.ts";
import { LoginDto, RegisterDto } from "./auth.dto.ts";
import { getSessionToken } from "./auth.middleware.ts";
import { AuthService, sessionMaxAge } from "./auth.service.ts";

const authService = container.get(AuthService);

export const authController = new Elysia({
  name: "auth.controller",
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  },
})
  .onError(({ code }) => {
    if (code === "VALIDATION") return status(422, { error: "Enter a valid username and password." });
    if (code === "PARSE") return status(400, { error: "The request contains invalid JSON." });
  })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .post("/register", async ({ body, cookie }) => {
    const session = await authService.register(body);
    cookie.allied_session.set({ value: session.token, maxAge: sessionMaxAge });
    return status(201, session);
  }, { body: RegisterDto })
  .post("/login", async ({ body, cookie }) => {
    const session = await authService.login(body);
    cookie.allied_session.set({ value: session.token, maxAge: sessionMaxAge });
    return session;
  }, { body: LoginDto })
  .post("/logout", ({ cookie }) => {
    cookie.allied_session.remove();
    return status(204);
  })
  .get("/me", async ({ cookie, headers }) =>
    authService.getCurrentUser(getSessionToken(cookie.allied_session.value, headers.authorization)));

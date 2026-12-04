import { t } from "elysia";

const credentials = t.Object({
  login: t.String({ pattern: "^(?=[\\s\\S]*\\S)[^\\u0000]+$", maxLength: 128 }),
  password: t.String({ pattern: "\\S", maxLength: 1024 }),
});

export const RegisterDto = credentials;
export const LoginDto = credentials;

export type RegisterDto = typeof RegisterDto.static;
export type LoginDto = typeof LoginDto.static;

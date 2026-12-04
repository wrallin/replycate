import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { status } from "elysia";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Database } from "../../infra/db.ts";
import type { LoginDto, RegisterDto } from "./auth.dto.ts";

const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 ** 2 };
const dummyHash = `${"0".repeat(32)}:${"0".repeat(64)}`;
export const sessionMaxAge = 60 * 60;

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export class AuthService {
  private readonly db: Database;

  private readonly jwtSecret: string | undefined;

  constructor(db: Database, jwtSecret: string | undefined) {
    this.db = db;
    this.jwtSecret = jwtSecret;
  }

  private requireJwtSecret() {
    const secret = this.jwtSecret;
    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new Error("JWT_SECRET must be at least 32 bytes.");
    }
    return secret;
  }

  private async hashPassword(password: string) {
    const salt = randomBytes(16);
    const hash = await deriveKey(password, salt);
    return `${salt.toString("hex")}:${hash.toString("hex")}`;
  }

  private async comparePasswords(password: string, passwordHash: string) {
    const match = /^([a-f0-9]{32}):([a-f0-9]{64})$/.exec(passwordHash);
    if (!match) return false;

    const salt = Buffer.from(match[1], "hex");
    const expected = Buffer.from(match[2], "hex");
    const actual = await deriveKey(password, salt);
    return timingSafeEqual(actual, expected);
  }

  private getToken(userId: number, secret: string) {
    return jwt.sign({}, secret, {
      algorithm: "HS256",
      subject: String(userId),
      expiresIn: sessionMaxAge,
    });
  }

  validateToken(token: string | undefined) {
    const unauthorized = status(401, { error: "Sign in again to continue." });
    if (!token) throw unauthorized;

    const secret = this.requireJwtSecret();
    let payload: JwtPayload | string;
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) throw unauthorized;
      throw error;
    }

    if (typeof payload === "string" || payload.exp === undefined
      || typeof payload.sub !== "string" || !/^[1-9]\d{0,9}$/.test(payload.sub)) {
      throw unauthorized;
    }

    const userId = Number(payload.sub);
    if (userId > 2147483647) throw unauthorized;
    return userId;
  }

  async getCurrentUser(token: string | undefined) {
    const id = this.validateToken(token);
    const user = await this.db.orm.public.User.where({ id }).select("id", "login").first();
    if (!user) throw status(401, { error: "Sign in again to continue." });
    return user;
  }

  async login({ login, password }: LoginDto) {
    const user = await this.db.orm.public.User.first({ login: login.trim() });
    const valid = await this.comparePasswords(password, user?.passwordHash ?? dummyHash);
    if (!user || !valid) {
      throw status(401, { error: "The username or password is incorrect." });
    }

    return {
      user: { id: user.id, login: user.login },
      token: this.getToken(user.id, this.requireJwtSecret()),
    };
  }

  async register({ login, password }: RegisterDto) {
    const secret = this.requireJwtSecret();
    const passwordHash = await this.hashPassword(password);
    let user;

    try {
      user = await this.db.orm.public.User.select("id", "login").create({
        login: login.trim(),
        passwordHash,
      });
    } catch (error) {
      if (error instanceof Error && "constraint" in error && error.constraint === "User_login_key") {
        throw status(409, { error: "That username is already taken." });
      }
      throw error;
    }

    return { user, token: this.getToken(user.id, secret) };
  }
}

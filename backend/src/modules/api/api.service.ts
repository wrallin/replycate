import { createHash, randomBytes } from "node:crypto";
import { status } from "elysia";
import type { Database } from "../../infra/db.ts";

const nowInSeconds = () => Math.floor(Date.now() / 1000);
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
const secondsPerDay = 86400;

// The database column stores the Unix expiration time in seconds, or 0 for no expiration.
function expirationTime(ttlDays: number) {
  if (ttlDays === 0) return 0;
  const expiresAt = nowInSeconds() + ttlDays * secondsPerDay;
  if (expiresAt > 2147483647) throw status(422, { error: "The API key lifetime is too long." });
  return expiresAt;
}

function keyMetadata({ id, ttl }: { id: number; ttl: number }) {
  return { id, expiresAt: ttl === 0 ? null : new Date(ttl * 1000).toISOString() };
}

export class ApiService {
  private readonly db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async create(userId: number, ttlDays = 0) {
    const apiKey = randomBytes(16).toString("hex");
    const key = await this.db.orm.public.APIKey.select("id", "ttl").create({
      userId,
      apikey_hash: hashKey(apiKey),
      ttl: expirationTime(ttlDays),
    });
    return { ...keyMetadata(key), apiKey };
  }

  async list(userId: number) {
    const keys = await this.db.orm.public.APIKey.where({ userId }).select("id", "ttl")
      .orderBy(key => key.id.desc()).all();
    return keys.map(keyMetadata);
  }

  async delete(userId: number, id: number) {
    const deleted = await this.db.orm.public.APIKey.where({ userId, id }).deleteAndCount();
    if (!deleted) throw status(404, { error: "API key not found." });
  }

  async update(userId: number, id: number, ttlDays: number) {
    const key = await this.db.orm.public.APIKey.where({ userId, id }).select("id", "ttl")
      .update({ ttl: expirationTime(ttlDays) });
    if (!key) throw status(404, { error: "API key not found." });
    return keyMetadata(key);
  }

  async validateKey(apiKey: string | undefined) {
    const unauthorized = status(401, { error: "Missing or invalid API key." });
    if (!apiKey || !/^[a-f0-9]{32}$/.test(apiKey)) throw unauthorized;

    const key = await this.db.orm.public.APIKey.where({ apikey_hash: hashKey(apiKey) })
      .select("userId", "ttl").first();
    if (!key || (key.ttl !== 0 && key.ttl <= nowInSeconds())) throw unauthorized;
    return key.userId;
  }
}

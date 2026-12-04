import { t } from "elysia";
import { id } from "../../http/schemas.ts";

const ttl = t.Integer({ minimum: 0, maximum: 24855, description: "Lifetime in days. Use 0 for no expiration." });

export const ApiKeyParamsDto = t.Object({ keyId: id });
export const CreateApiKeyDto = t.Object({ ttl: t.Optional(ttl) });
export const UpdateApiKeyDto = t.Object({ ttl });

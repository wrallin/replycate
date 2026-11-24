import { t } from "elysia";
import { id } from "../../http/schemas.ts";

export const SourceParamsDto = t.Object({ projectId: id, sourceId: id });
export const SourceVersionParamsDto = t.Object({ ...SourceParamsDto.properties, number: id });

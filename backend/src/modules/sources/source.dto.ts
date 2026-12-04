import { t } from "elysia";
import { id } from "../../http/schemas.ts";

export const SourceParamsDto = t.Object({ projectId: id, sourceId: id });
export const ArchiveSourcesDto = t.Object({ ids: t.Array(id, { minItems: 1 }) });
export const SourceVersionParamsDto = t.Object({ ...SourceParamsDto.properties, number: id });

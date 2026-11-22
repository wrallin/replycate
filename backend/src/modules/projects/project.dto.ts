import { t } from "elysia";
import { id, nonBlank } from "../../http/schemas.ts";

export const ProjectParamsDto = t.Object({ projectId: id });
export const ProjectNameDto = t.Object({ name: nonBlank });
export type ProjectNameDto = typeof ProjectNameDto.static;

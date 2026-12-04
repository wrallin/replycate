import { t } from "elysia";
import { id, nonBlank } from "../../http/schemas.ts";

export const ProjectParamsDto = t.Object({ projectId: id });
export const ProjectNameDto = t.Object({ name: nonBlank });
export const ProjectSystemPromptDto = t.Object({ systemPrompt: t.String() });
export const DeploymentRevisionDto = t.Object({ revision: t.String({ pattern: "^[a-f0-9]{64}$" }) });
export type ProjectNameDto = typeof ProjectNameDto.static;
export type DeploymentRevisionDto = typeof DeploymentRevisionDto.static;

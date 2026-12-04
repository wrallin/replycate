import { t } from "elysia";
import { id, nonBlank } from "../../http/schemas.ts";
import { ProjectParamsDto } from "../projects/project.dto.ts";

export const ChatParamsDto = t.Object({ ...ProjectParamsDto.properties, chatId: id });
export const ChatTitleDto = t.Object({ title: nonBlank });
export const ProductionChatsQueryDto = t.Object({ noSources: t.Optional(t.Literal("1")) });
export const SendMessageDto = t.Object({ content: nonBlank });

export type ChatTitleDto = typeof ChatTitleDto.static;
export type SendMessageDto = typeof SendMessageDto.static;

import { t } from "elysia";
import { id, nonBlank } from "../../http/schemas.ts";

export const ChatParamsDto = t.Object({ chatId: id });
export const ChatTitleDto = t.Object({ title: nonBlank });
export const SendMessageDto = t.Object({ content: nonBlank });

export type ChatTitleDto = typeof ChatTitleDto.static;
export type SendMessageDto = typeof SendMessageDto.static;

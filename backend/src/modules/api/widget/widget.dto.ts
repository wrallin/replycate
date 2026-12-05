import { t } from "elysia";

export const WidgetParamsDto = t.Object({ widgetId: t.String({ format: "uuid" }) });
export const WidgetSettingsDto = t.Object({ enabled: t.Boolean() });
export const WidgetMessageDto = t.Object({ content: t.String({ pattern: "\\S", maxLength: 2000 }) });

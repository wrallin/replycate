import { getServerApi } from "../server";

export async function getApiKeys() {
  const { api } = await getServerApi();
  return api["api-keys"].get();
}

export async function getWidgetSettings(projectId: number) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).widget.get();
}

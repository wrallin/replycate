import { getServerApi } from "../server";

export async function getProjectSources(projectId: number) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).sources.get();
}

import { getServerApi } from "../server";

export async function getProjectAutotests(projectId: number) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).tests.get();
}

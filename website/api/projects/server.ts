import { notFound } from "next/navigation";
import { cache } from "react";
import { getServerApi } from "../server";

export const getWorkspaceProjects = cache(async () => {
  const { api } = await getServerApi();
  const result = await api.projects.get();
  if (result.error) throw new Error("Your projects could not be loaded.");
  return result.data;
});

export const getProjectDeployment = cache(async (projectId: number) => {
  const { api } = await getServerApi();
  const result = await api.projects({ projectId }).deployment.get();
  if (result.error) throw new Error("The project’s staged changes could not be loaded.");
  return result.data;
});

export const getWorkspaceProject = cache(async (id: string) => {
  const projectId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || projectId > 2147483647) notFound();
  const { api } = await getServerApi();
  const result = await api.projects({ projectId }).get();
  if (result.status === 404) notFound();
  if (result.error) throw new Error("This project could not be loaded.");
  return result.data;
});

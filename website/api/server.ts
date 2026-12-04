import { treaty } from "@elysiajs/eden";
import type { App } from "@allied-chatting/backend";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

export const getServerApi = cache(async () => {
  const token = (await cookies()).get("allied_session")?.value;
  if (!token) redirect("/login");

  const api = treaty<App>(process.env.API_URL ?? "http://localhost:3002", {
    headers: { authorization: `Bearer ${token}` },
    fetch: { cache: "no-store" },
    throwHttpError(error) {
      if (error.status === 401) redirect("/login");
      return false;
    },
  }).api;

  // Returning the nested Eden proxy directly makes async treat it as a thenable.
  return { api };
});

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

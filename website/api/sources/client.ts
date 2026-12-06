import { api } from "../client";

type SourceRoutes = ReturnType<typeof api.projects>["sources"];

export function createSource(projectId: number, body: Parameters<SourceRoutes["post"]>[0]) {
  return api.projects({ projectId }).sources.post(body);
}

export function searchSources(projectId: number, query: string) {
  return api.projects({ projectId }).search.get({ query: { query } });
}

export function archiveSources(projectId: number, ids: number[]) {
  return api.projects({ projectId }).sources.delete({ ids });
}

export function readSourceVersions(projectId: number, sourceId: number) {
  return api.projects({ projectId }).sources({ sourceId }).versions.get();
}

export function readSource(projectId: number, sourceId: number, version?: number) {
  const source = api.projects({ projectId }).sources({ sourceId });
  return version === undefined ? source.get() : source.versions({ number: version }).get();
}

export function updateSource(projectId: number, sourceId: number, body: Parameters<ReturnType<SourceRoutes>["put"]>[0]) {
  return api.projects({ projectId }).sources({ sourceId }).put(body);
}

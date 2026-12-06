import { api } from "../client";

type TestRoutes = ReturnType<typeof api.projects>["tests"];

export function createAutotest(projectId: number, fields: Parameters<TestRoutes["post"]>[0]) {
  return api.projects({ projectId }).tests.post(fields);
}

export function updateAutotest(projectId: number, autotestId: string, fields: Parameters<ReturnType<TestRoutes>["put"]>[0]) {
  return api.projects({ projectId }).tests({ autotestId }).put(fields);
}

export function deleteAutotest(projectId: number, autotestId: string) {
  return api.projects({ projectId }).tests({ autotestId }).delete();
}

export function runAutotest(projectId: number, autotestId: string, revision: string) {
  return api.projects({ projectId }).tests({ autotestId }).run.post({ revision });
}

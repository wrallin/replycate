import { api } from "../client";

export function createProject(name: string) {
  return api.projects.post({ name });
}

export function renameProject(projectId: number, name: string) {
  return api.projects({ projectId }).patch({ name });
}

export function deleteProject(projectId: number) {
  return api.projects({ projectId }).delete();
}

export function readProjectDeployment(projectId: number) {
  return api.projects({ projectId }).deployment.get();
}

export function publishProject(projectId: number, revision: string) {
  return api.projects({ projectId }).publish.post({ revision });
}

export function saveProjectPrompt(projectId: number, systemPrompt: string) {
  return api.projects({ projectId })["system-prompt"].put({ systemPrompt });
}

import { api } from "../client";

export function issueApiKey(ttl: number) {
  return api["api-keys"].post({ ttl });
}

export function revokeApiKey(keyId: number) {
  return api["api-keys"]({ keyId }).delete();
}

export function updateWidgetSettings(projectId: number, enabled: boolean) {
  return api.projects({ projectId }).widget.put({ enabled });
}

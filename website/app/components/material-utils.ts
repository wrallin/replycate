import { uploadPathIssue, uploadSizeIssue } from "@allied-chatting/backend/upload-policy";

export function fileIssue(file: File) {
  const pathIssue = uploadPathIssue(file.webkitRelativePath || file.name);
  if (pathIssue) return pathIssue;
  const sizeIssue = uploadSizeIssue(file.name, file.size);
  if (sizeIssue) return sizeIssue;
  if (!file.size) return "This file is empty.";
}

export function materialError(error: { status?: number; value?: unknown } | null, fallback: string) {
  const body = error?.value;
  if (error?.status && error.status < 500 && body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

export function formatMaterialDate(value: string | Date) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

import { skipUploadDirectory } from "@allied-chatting/backend/upload-policy";

export type UploadItem =
  | { file: File; path?: string }
  | { path: string; kind: "skipped" | "failed"; message: string };

const skippedFolder = (path: string): UploadItem => ({ path, kind: "skipped", message: "Служебная папка." });

export function pickedFiles(files: File[]): UploadItem[] {
  const items: UploadItem[] = [];
  const ignored = new Set<string>();
  for (const file of files) {
    const path = file.webkitRelativePath;
    const directories = path.split("/").slice(0, -1);
    const index = directories.findIndex(skipUploadDirectory);
    if (index === -1) items.push(path ? { file, path } : { file });
    else {
      const folder = directories.slice(0, index + 1).join("/") + "/";
      if (!ignored.has(folder)) items.push(skippedFolder(folder));
      ignored.add(folder);
    }
  }
  return items;
}

export async function droppedFiles(transfer: DataTransfer, signal: AbortSignal): Promise<UploadItem[]> {
  // The browser only exposes the drag data store during the synchronous drop event.
  const roots = Array.from(transfer.items).filter(item => item.kind === "file")
    .map(item => item.webkitGetAsEntry?.() ?? item.getAsFile());
  if (!roots.length) return pickedFiles(Array.from(transfer.files));
  const items: UploadItem[] = [];
  async function visit(entry: FileSystemEntry, parent = "") {
    if (signal.aborted) return;
    const path = parent + entry.name;
    try {
      if (entry.isDirectory) {
        if (skipUploadDirectory(entry.name)) { items.push(skippedFolder(path + "/")); return; }
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        while (!signal.aborted) {
          const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
          if (!batch.length) break;
          for (const child of batch) await visit(child, path + "/");
        }
      } else if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        items.push(parent ? { file, path } : { file });
      } else {
        items.push({ path, kind: "skipped", message: "Браузер не предоставил файл." });
      }
    } catch {
      items.push({ path, kind: "failed", message: "Браузер не смог прочитать файл или папку." });
    }
  }
  for (const root of roots) {
    if (signal.aborted) break;
    if (root instanceof File) items.push({ file: root });
    else if (root) await visit(root);
    else items.push({ path: "Перетащенный объект", kind: "failed", message: "Выберите файл или папку кнопкой загрузки." });
  }
  return items;
}

import { InvalidInput } from "../errors.ts";

export const maxUploadBytes = 1_048_576;

const skippedDirectories = new Set([
  ".git", ".hg", ".svn", ".next", ".nuxt", ".turbo", ".cache", ".venv", "venv",
  "node_modules", ".pnpm-store", "vendor", "dist", "build", "out", "target", "coverage", "__pycache__",
  ".ssh", ".aws", ".gnupg",
]);

export function skipUploadDirectory(name: string) {
  return skippedDirectories.has(name.toLowerCase());
}

const binaryFile = /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|tiff?|pdf|docx?|xlsx?|pptx?|zip|gz|bz2|xz|7z|rar|tar|jar|class|pyc|wasm|exe|dll|dylib|so|woff2?|ttf|otf|mp[34]|mov|avi|wav|sqlite3?|db|bin)$/i;
const privateFile = /^(?:\.env(?:\..+)?|\.envrc|\.npmrc|\.pypirc|\.netrc|id_(?:rsa|ed25519|ecdsa|dsa)|credentials\.json)$|\.(?:key|pem|p12|pfx)$/i;
const envTemplate = /^\.env(?:\.[\w-]+)*\.(?:example|sample|template)$/i;

export function uploadPathIssue(path: string): string | undefined {
  const parts = path.split("/");
  if (path.length > 4096 || /^[A-Za-z]:/.test(path) || /[\\\x00-\x1f\x7f]/.test(path)
      || parts.some(part => !part.trim() || part === "." || part === ".." || part.length > 255)) {
    return "Нужен относительный путь к файлу.";
  }
  if (parts.slice(0, -1).some(skipUploadDirectory) || parts.at(-1)?.toLowerCase() === ".git") return "Служебная папка.";
  const name = parts[parts.length - 1];
  if (privateFile.test(name) && !envTemplate.test(name)) return "Файл настроек доступа или закрытый ключ.";
  if (binaryFile.test(name) || name === ".DS_Store" || name.toLowerCase() === "thumbs.db") return "Двоичный файл.";
}

export function decodeUploadText(buffer: ArrayBuffer): string {
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
  catch { throw new InvalidInput("Нужен текстовый файл в кодировке UTF-8."); }
  if (/[\x00-\x08\x0e-\x1f\x7f]/.test(text)) throw new InvalidInput("Файл содержит двоичные данные.");
  if (!text.trim()) throw new InvalidInput("В файле нет текста для импорта.");
  return text;
}

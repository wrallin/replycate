export const maxUploadBytes = 1_048_576;
export const maxDocumentUploadBytes = 10 * maxUploadBytes;

export function documentUploadFormat(name: string) {
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (extension === ".pdf") return "pdf";
  if (extension === ".docx") return "docx";
}

export function uploadSizeIssue(name: string, size: number) {
  const document = documentUploadFormat(name);
  if (size > (document ? maxDocumentUploadBytes : maxUploadBytes)) {
    return document ? "Choose a PDF or DOCX up to 10 MB." : "Choose a text file up to 1 MB.";
  }
}

const skippedDirectories = new Set([
  ".git", ".hg", ".svn", ".next", ".nuxt", ".turbo", ".cache", ".venv", "venv",
  "node_modules", ".pnpm-store", "vendor", "dist", "build", "out", "target", "coverage", "__pycache__",
  ".ssh", ".aws", ".gnupg",
]);

export function skipUploadDirectory(name: string) {
  return skippedDirectories.has(name.toLowerCase());
}

const binaryFile = /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|tiff?|doc|xlsx?|pptx?|zip|gz|bz2|xz|7z|rar|tar|jar|class|pyc|wasm|exe|dll|dylib|so|woff2?|ttf|otf|mp[34]|mov|avi|wav|sqlite3?|db|bin)$/i;
const privateFile = /^(?:\.env(?:\..+)?|\.envrc|\.npmrc|\.pypirc|\.netrc|id_(?:rsa|ed25519|ecdsa|dsa)|credentials\.json)$|\.(?:key|pem|p12|pfx)$/i;
const envTemplate = /^\.env(?:\.[\w-]+)*\.(?:example|sample|template)$/i;

export function uploadPathIssue(path: string): string | undefined {
  if (path.length > 4096 || /^[A-Za-z]:/.test(path) || /[\\\x00-\x1f\x7f]/.test(path)) {
    return "Use a relative file path.";
  }
  const parts = path.split("/");
  for (const part of parts) {
    if (!part.trim() || part === "." || part === ".." || part.length > 255) {
      return "Use a relative file path.";
    }
  }

  const name = parts[parts.length - 1];
  const directories = parts.slice(0, -1);
  if (directories.some(skipUploadDirectory) || name.toLowerCase() === ".git") {
    return "System folders are excluded.";
  }
  if (privateFile.test(name) && !envTemplate.test(name)) {
    return "Credential files and private keys are excluded.";
  }
  if (binaryFile.test(name) || name === ".DS_Store" || name.toLowerCase() === "thumbs.db") {
    return "Use a text file, PDF, or DOCX.";
  }
}

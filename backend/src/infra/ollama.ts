export class OllamaError extends Error {}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function request(path: "/api/chat" | "/api/embeddings", body: object): Promise<unknown> {
  try {
    const url = new URL(path, process.env.OLLAMA_URL || "http://127.0.0.1:11434");
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) throw new OllamaError(`Ollama вернула HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error instanceof OllamaError) throw error;
    throw new OllamaError("Не удалось получить ответ от Ollama.", { cause: error });
  }
}

export async function calcEmbed(text: string, model = "nomic-embed-text"): Promise<number[]> {
  const result = await request("/api/embeddings", { model, prompt: text });
  const vector = isRecord(result) ? result.embedding : null;
  if (!Array.isArray(vector) || vector.length !== 768 || !vector.every(Number.isFinite)) {
    throw new OllamaError("Ollama вернула некорректный эмбеддинг.");
  }
  return vector;
}

export async function generateReply(messages: ChatMessage[], options: { think?: boolean } = {}): Promise<string> {
  const result = await request("/api/chat", { model: "qwen3:1.7b", stream: false, messages, ...options });
  const content = isRecord(result) && isRecord(result.message) ? result.message.content : null;
  if (typeof content !== "string" || !content.trim()) throw new OllamaError("Ollama вернула пустой ответ.");
  return content.trim();
}

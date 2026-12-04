export class AIError extends Error {}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export class AiService {
  private readonly apiKey: string | undefined;
  private readonly fetch: typeof fetch;

  constructor(apiKey: string | undefined, fetch: typeof globalThis.fetch) {
    this.apiKey = apiKey?.trim();
    this.fetch = fetch;
  }

  private async request(path: "/embeddings" | "/chat/completions", body: object): Promise<unknown> {
    if (!this.apiKey) throw new AIError("Set FIREWORKS_API_KEY to enable the AI service.");

    try {
      const response = await this.fetch(`https://api.fireworks.ai/inference/v1${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(path === "/embeddings" ? 15_000 : 120_000),
      });
      if (!response.ok) throw new AIError(`Fireworks returned HTTP ${response.status}.`);
      return await response.json();
    } catch (error) {
      if (error instanceof AIError) throw error;
      throw new AIError("Could not reach Fireworks.", { cause: error });
    }
  }

  async embed(text: string): Promise<number[]> {
    const result = await this.request("/embeddings", {
      model: "nomic-ai/nomic-embed-text-v1.5",
      input: text,
    });
    const invalidEmbedding = "Fireworks returned an invalid embedding.";
    if (!isRecord(result) || !Array.isArray(result.data)) throw new AIError(invalidEmbedding);

    const first = result.data[0];
    if (!isRecord(first)) throw new AIError(invalidEmbedding);

    const vector = first.embedding;
    if (!Array.isArray(vector) || vector.length !== 768 || !vector.every(Number.isFinite)) {
      throw new AIError(invalidEmbedding);
    }
    return vector;
  }

  async generateReply(messages: ChatMessage[]): Promise<string> {
    const result = await this.request("/chat/completions", {
      model: "accounts/fireworks/models/glm-5p3-flash",
      messages,
      stream: false,
      max_tokens: 2048,
    });
    const missingAnswer = "Fireworks returned an empty answer.";
    if (!isRecord(result) || !Array.isArray(result.choices)) throw new AIError(missingAnswer);

    const first = result.choices[0];
    if (!isRecord(first) || !isRecord(first.message)) throw new AIError(missingAnswer);

    const content = first.message.content;
    if (typeof content !== "string") throw new AIError(missingAnswer);
    const text = content.trim();
    if (!text) throw new AIError(missingAnswer);
    return text;
  }
}

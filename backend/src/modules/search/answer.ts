import { generateReply } from "../../infra/ollama.ts";

export type Turn = { role: "user" | "assistant"; content: string };

export async function answer(question: string, history: Turn[], _projectId: number | null) {
  const reply = await generateReply([...history, { role: "user", content: question }], { think: false });
  return { answer: reply, citations: [] };
}

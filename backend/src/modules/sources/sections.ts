import { AIError, calcEmbed } from "../../infra/ai.ts";
import type { Section } from "./document.ts";

export async function embedSections(page: string, sections: Section[]) {
  const rows = [];
  let embeddingsAvailable = true;
  for (const { title, context } of sections) {
    let contextVector: number[] | null = null;
    if (embeddingsAvailable) {
      const heading = title === page ? page : `${page}\n${title}`;
      try {
        contextVector = await calcEmbed(`${heading}\n${context}`);
      } catch (error) {
        if (!(error instanceof AIError)) throw error;
        embeddingsAvailable = false;
        console.warn("Saving source with keyword search.", error.message);
      }
    }
    rows.push({ page, title, context, context_vector: contextVector });
  }
  return rows;
}

import { calcEmbed } from "../../infra/ollama.ts";
import type { Section } from "./document.ts";

export async function embedSections(page: string, sections: Section[]) {
  const pageVector = await calcEmbed(page);
  const rows = [];
  for (const { title, context } of sections) {
    rows.push({
      page, title, context,
      page_vector: pageVector,
      title_vector: title === page ? pageVector : await calcEmbed(title),
      context_vector: await calcEmbed(context),
    });
  }
  return rows;
}

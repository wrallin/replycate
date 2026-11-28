import { DataRequestError } from "../../errors.ts";
import type { Database } from "../../infra/db.ts";
import type { answerFromData, Turn } from "../search/answer.ts";
import type { search } from "../search/search.ts";
import type { WriteDataDto } from "./data.dto.ts";
import type { ParsedDocument } from "./document.ts";
import type { embedSections } from "./sections.ts";

export class DataService {
  private readonly db: Database;
  private readonly embedSections: typeof embedSections;
  private readonly searchSections: typeof search;
  private readonly generateAnswer: typeof answerFromData;

  constructor(db: Database, embed: typeof embedSections, searchSections: typeof search, generateAnswer: typeof answerFromData) {
    this.db = db;
    this.embedSections = embed;
    this.searchSections = searchSections;
    this.generateAnswer = generateAnswer;
  }

  private standalone(collection = this.db.orm.public.Data) {
    return collection.where((row) => row.sourceSection.none());
  }

  list() {
    return this.standalone().all();
  }

  listSections() {
    return this.standalone().select("id", "page", "title", "context").all();
  }

  async get(id: number) {
    const row = await this.standalone().where({ id }).first();
    if (!row) throw new DataRequestError(404, "Record not found");
    return row;
  }

  private async embedRow({ page, title, context }: WriteDataDto) {
    if (!page.trim() || !title.trim() || !context.trim()) throw new DataRequestError(400, "Fields must not be empty");
    const [row] = await this.embedSections(page, [{ title, context }]);
    return { ...row, page: page.trim(), title: title.trim(), context };
  }

  async create(input: WriteDataDto) {
    const row = await this.embedRow(input);
    const { id } = await this.db.orm.public.Data.select("id").create(row);
    return { message: "Added", id };
  }

  async replace(id: number, input: WriteDataDto) {
    const row = await this.embedRow(input);
    const updated = await this.standalone().where({ id }).select("id").update(row);
    if (!updated) throw new DataRequestError(404, "Data not found");
    return { message: "Updated", id };
  }

  async delete(id: number) {
    const deleted = await this.standalone().where({ id }).deleteAndCount();
    if (!deleted) throw new DataRequestError(404, "Data not found");
    return { message: "Deleted", id };
  }

  async importStandalone({ page, sections }: ParsedDocument) {
    const skipped = { page, inserted: 0, skipped: true };
    if (await this.standalone().where({ page }).select("id").first()) return skipped;

    const rows = await this.embedSections(page, sections);
    return this.db.transaction(async (tx) => {
      // An upload of the same page may finish while Ollama generates the embeddings.
      await tx.execute(tx.raw.sql`SELECT pg_advisory_xact_lock(hashtext(${page}))`.affectedCount().build());
      if (await this.standalone(tx.orm.public.Data).where({ page }).select("id").first()) return skipped;
      const inserted = await tx.orm.public.Data.createAndCount(rows);
      return { page, inserted, skipped: false };
    });
  }

  private async contexts(query: string, limit?: number) {
    const hits = await this.searchSections(query, "data", limit);
    return hits.map((hit) => hit.context);
  }

  search(query: string, limit?: number) {
    if (!query.trim()) throw new DataRequestError(400, "Query cannot be empty");
    return this.contexts(query, limit);
  }

  async answer(question: string, history: Turn[] = [], emptyStatus: 404 | 500 = 404) {
    const contexts = await this.contexts(question);
    if (!contexts.length) throw new DataRequestError(emptyStatus, "No similar context found");
    return { question, answer: await this.generateAnswer(question, history, contexts) };
  }

  answerWithHistory(messages: string[]) {
    const history: Turn[] = messages.slice(0, -1).map((content, index) => ({
      role: index % 2 === 0 ? "user" : "assistant", content,
    }));
    return this.answer(messages[messages.length - 1], history, 500);
  }
}

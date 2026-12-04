import { randomUUID } from "node:crypto";
import { status } from "elysia";
import type { Database } from "../../../infra/db.ts";
import type { SearchService, SearchHit } from "../../search/search.service.ts";
import type { BotConfig, DeploymentService } from "../deployment.service.ts";
import type { DeploymentRevisionDto } from "../project.dto.ts";
import type { AutotestDto } from "./autotests.dto.ts";

const autotestFields = ["id", "question", "expectedWords"] as const;
type Autotest = { id: string; question: string; expectedWords: readonly string[] };

function splitExpectedWords(entries: readonly string[]) {
  const words = entries.flatMap(entry => entry.split(/[,\n]/)).map(word => word.trim()).filter(Boolean);
  return [...new Set(words)];
}

function cleanFields({ question, expectedWords }: AutotestDto) {
  const words = splitExpectedWords(expectedWords);
  if (words.length < 1 || words.length > 20) {
    throw status(422, { error: "Enter between 1 and 20 expected words or phrases." });
  }
  return { question: question.trim(), expectedWords: words };
}

function normalize(text: string) {
  return text.normalize("NFC").toLowerCase().trim().replace(/\s+/gu, " ");
}

const wordCharacter = "[\\p{L}\\p{M}\\p{N}\\p{Pc}]";

export class AutotestService {
  private readonly db: Database;
  private readonly deployment: DeploymentService;
  private readonly search: SearchService;

  constructor(db: Database, deployment: DeploymentService, search: SearchService) {
    this.db = db;
    this.deployment = deployment;
    this.search = search;
  }

  private autotestsForProject(projectId: number) {
    return this.db.orm.public.Autotest.where({ projectId }).select(...autotestFields);
  }

  async list(projectId: number): Promise<Autotest[]> {
    const tests = await this.autotestsForProject(projectId).orderBy(test => test.position.asc()).all();
    return tests.map(test => ({ ...test, expectedWords: splitExpectedWords(test.expectedWords) }));
  }

  async create(projectId: number, body: AutotestDto) {
    const fields = cleanFields(body);
    return this.db.transaction(async tx => {
      const project = await tx.orm.public.Project.where({ id: projectId }).select("id").forNoKeyUpdate().first();
      if (!project) throw status(404, { error: "Project not found." });

      const autotests = await tx.orm.public.Autotest.where({ projectId })
        .select("position").orderBy(test => test.position.desc()).all();
      if (autotests.length >= 30) throw status(409, { error: "This project already has 30 tests." });

      const position = (autotests[0]?.position ?? -1) + 1;
      return tx.orm.public.Autotest.select(...autotestFields).create({
        id: randomUUID(), projectId, position, ...fields,
      });
    });
  }

  async update(projectId: number, id: string, body: AutotestDto) {
    const test = await this.autotestsForProject(projectId).where({ id }).update(cleanFields(body));
    if (!test) throw status(404, { error: "Test not found." });
    return test;
  }

  async delete(projectId: number, id: string) {
    const deleted = await this.db.orm.public.Autotest.where({ id, projectId }).deleteAndCount();
    if (!deleted) throw status(404, { error: "Test not found." });
  }

  async run(projectId: number, id: string, { revision }: DeploymentRevisionDto) {
    const stored = await this.autotestsForProject(projectId).where({ id }).first();
    if (!stored) throw status(404, { error: "Test not found." });
    const test = { ...stored, expectedWords: splitExpectedWords(stored.expectedWords) };
    if (test.expectedWords.length === 0) throw status(422, { error: "Add the words or phrases this answer should contain." });
    const deployment = await this.deployment.readDeployment(projectId);
    if (deployment.revision !== revision) {
      throw status(409, { error: "The project changed. Refresh and run the test again." });
    }

    const livePassages = this.search.findPassages(test.question, projectId, deployment.live.materials);
    if (!deployment.hasChanges) {
      const live = await this.checkAnswer(test, deployment.live, livePassages);
      return { live, draft: null };
    }

    let stagedPassages = livePassages;
    if (deployment.changes.length > 0) {
      stagedPassages = this.search.findPassages(test.question, projectId, deployment.staged.materials);
    }

    const [live, draft] = await Promise.all([
      this.checkAnswer(test, deployment.live, livePassages),
      this.checkAnswer(test, deployment.staged, stagedPassages),
    ]);
    return { live, draft };
  }

  private async checkAnswer(
    test: Autotest,
    config: BotConfig,
    passages: Promise<SearchHit[]>,
  ) {
    const reply = await this.search.answer(test.question, [], config.systemPrompt, await passages);
    const text = normalize(reply.answer.replace(/\[\d+\]/g, " "));
    const matchedWords: string[] = [];
    const missingWords: string[] = [];

    for (const word of test.expectedWords) {
      const literal = normalize(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`(?<!${wordCharacter})${literal}(?!${wordCharacter})`, "u");
      (pattern.test(text) ? matchedWords : missingWords).push(word);
    }

    return { answer: reply.answer, passed: missingWords.length === 0, matchedWords, missingWords };
  }
}

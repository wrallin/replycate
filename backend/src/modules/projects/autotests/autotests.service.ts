import { randomUUID } from "node:crypto";
import { posix } from "node:path";
import { status } from "elysia";
import { db, type Database } from "../../../infra/db.ts";
import { answer } from "../../search/answer.ts";
import { search, type SearchHit } from "../../search/search.ts";
import { readDeployment, type BotConfig } from "../deployment.ts";
import type { DeploymentRevisionDto } from "../project.dto.ts";
import type { AutotestDto } from "./autotests.dto.ts";

type Autotest = { id: string; question: string; requiredFiles: string[] };

export function formatAutotest(test: { id: string; question: string; requiredFiles: { path: string }[] }): Autotest {
  return { id: test.id, question: test.question, requiredFiles: test.requiredFiles.map(file => file.path) };
}

function autotestsWithFiles(projectId: number) {
  return db.orm.public.Autotest.where({ projectId }).select("id", "question")
    .include("requiredFiles", files => files.select("path").orderBy(file => file.position.asc()));
}

export async function listAutotests(projectId: number) {
  const autotests = await autotestsWithFiles(projectId).orderBy(test => test.position.asc()).all();
  return autotests.map(formatAutotest);
}

async function validateRequiredFiles(
  client: Pick<Database, "orm">,
  projectId: number,
  body: AutotestDto,
  previouslyRequired: string[] = [],
) {
  const activeSources = client.orm.public.Source.where({ projectId, archivedAt: null });
  if ("sourceIds" in body) {
    const requestedIds = body.sourceIds;
    const sources = await activeSources
      .where(source => source.id.in(requestedIds))
      .select("id", "title")
      .all();

    const requiredFiles: string[] = [];
    for (const sourceId of requestedIds) {
      const source = sources.find(item => item.id === sourceId);
      if (!source) {
        throw status(422, { error: "Choose active materials from this project." });
      }
      requiredFiles.push(source.title);
    }
    return requiredFiles;
  }

  const { requiredFiles } = body;
  const addedPaths = requiredFiles.filter(path => !previouslyRequired.includes(path));
  if (addedPaths.length === 0) return requiredFiles;

  const sources = await activeSources.where(source => source.title.in(addedPaths)).select("id").all();
  if (sources.length !== addedPaths.length) {
    throw status(422, { error: "Choose active materials from this project." });
  }
  return requiredFiles;
}

function fileRows(paths: string[]) {
  return paths.map((path, position) => ({ path, position }));
}

export async function createAutotest(projectId: number, body: AutotestDto) {
  return db.transaction(async tx => {
    const project = await tx.orm.public.Project.where({ id: projectId }).select("id").forNoKeyUpdate().first();
    if (!project) throw status(404, { error: "Project not found." });

    const autotests = await tx.orm.public.Autotest.where({ projectId })
      .select("position").orderBy(test => test.position.desc()).all();
    if (autotests.length >= 30) throw status(409, { error: "This project already has 30 tests." });

    const position = (autotests[0]?.position ?? -1) + 1;
    const requiredFiles = await validateRequiredFiles(tx, projectId, body);
    const question = body.question.trim();
    const { id } = await tx.orm.public.Autotest.create({
      id: randomUUID(), projectId, question, position,
      requiredFiles: files => files.create(fileRows(requiredFiles)),
    });
    return { id, question, requiredFiles };
  });
}

export async function editAutotest(projectId: number, id: string, body: AutotestDto) {
  return db.transaction(async tx => {
    const autotest = tx.orm.public.Autotest.where({ id, projectId });
    const existing = await autotest.select("id").forNoKeyUpdate().first();
    if (!existing) throw status(404, { error: "Test not found." });

    const files = tx.orm.public.AutotestFile.where({ autotestId: id });
    const previousFiles = await files.select("path").all();
    const previousPaths = previousFiles.map(file => file.path);
    const requiredFiles = await validateRequiredFiles(tx, projectId, body, previousPaths);
    const question = body.question.trim();

    await files.deleteAndCount();
    await autotest.update({
      question,
      requiredFiles: rows => rows.create(fileRows(requiredFiles)),
    });
    return { id, question, requiredFiles };
  });
}

export async function deleteAutotest(projectId: number, id: string) {
  const deleted = await db.orm.public.Autotest.where({ id, projectId }).deleteAndCount();
  if (!deleted) throw status(404, { error: "Test not found." });
}

export async function runAutotest(projectId: number, id: string, { revision }: DeploymentRevisionDto) {
  const row = await autotestsWithFiles(projectId).where({ id }).first();
  if (!row) throw status(404, { error: "Test not found." });
  const test = formatAutotest(row);
  if (test.requiredFiles.length === 0) throw status(422, { error: "Choose the materials this test should cite." });
  const deployment = await readDeployment(projectId);
  if (deployment.revision !== revision) {
    throw status(409, { error: "The project changed. Refresh and run the test again." });
  }

  const livePassages = search(test.question, projectId, deployment.live.materials);
  if (!deployment.hasChanges) {
    const live = await checkAutotestAnswer(test, deployment.live, livePassages);
    return { live, draft: null };
  }

  let stagedPassages = livePassages;
  if (deployment.changes.length > 0) {
    stagedPassages = search(test.question, projectId, deployment.staged.materials);
  }

  const [live, draft] = await Promise.all([
    checkAutotestAnswer(test, deployment.live, livePassages),
    checkAutotestAnswer(test, deployment.staged, stagedPassages),
  ]);
  return { live, draft };
}

async function checkAutotestAnswer(
  test: Autotest,
  config: BotConfig,
  passages: Promise<SearchHit[]>,
) {
  const reply = await answer(test.question, [], config.systemPrompt, await passages);
  const pathBySourceId = new Map<number, string>();
  for (const material of config.materials) {
    pathBySourceId.set(material.sourceId, material.title);
  }

  const cited = new Set<string>();
  for (const match of reply.answer.matchAll(/\[(\d+)\]/g)) {
    const citation = reply.citations[Number(match[1]) - 1];
    if (!citation) continue;

    const path = pathBySourceId.get(citation.sourceId);
    if (path) cited.add(path);
  }

  const availableFiles = [...pathBySourceId.values()];
  const result = checkFiles(test.requiredFiles, availableFiles, cited);
  return { answer: reply.answer, citedFiles: [...cited], ...result };
}

function checkFiles(requiredFiles: string[], availableFiles: string[], cited: Set<string>) {
  const missingFiles: string[] = [];
  const ambiguousFiles: string[] = [];
  for (const path of requiredFiles) {
    if (availableFiles.includes(path)) {
      if (!cited.has(path)) missingFiles.push(path);
      continue;
    }

    const name = posix.basename(path);
    const matches = availableFiles.filter(candidate => posix.basename(candidate) === name);
    if (matches.length > 1) {
      ambiguousFiles.push(path);
      continue;
    }

    const [matchedPath] = matches;
    if (!matchedPath) {
      missingFiles.push(path);
      continue;
    }

    const matchedPathAlreadyRequired = requiredFiles.includes(matchedPath);
    if (matchedPathAlreadyRequired) {
      missingFiles.push(path);
      continue;
    }

    const anotherRequirementHasSameName = requiredFiles.some(other => other !== path && posix.basename(other) === name);
    if (anotherRequirementHasSameName) {
      ambiguousFiles.push(path);
      continue;
    }

    if (!cited.has(matchedPath)) {
      missingFiles.push(path);
    }
  }
  const passed = missingFiles.length === 0 && ambiguousFiles.length === 0;
  return { passed, missingFiles, ambiguousFiles };
}

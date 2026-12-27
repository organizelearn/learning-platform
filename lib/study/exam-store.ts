import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  blueprint,
  checkBlueprint,
  scoreRun,
  type Blueprint,
  type MockRun,
  type RunSummary,
} from "./exam";
import { docVersions, latestDoc, listDocs, saveDoc, type Doc } from "./docs";
import { keyOf, StudyError, type Catalog } from "./logic";
import { studyCatalog } from "./deck-store";
import { type Actor } from "./store";
import { questionsOf, shuffle } from "./types";

const id = z.uuid();
const answers = z.record(z.uuid(), z.string().min(1).max(1000));
export const examInput = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("blueprint"),
      id,
      key: z.uuid(),
      baseVersion: z.number().int().min(0),
      value: blueprint,
    })
    .strict(),
  // `id` becomes the ID of the run.
  z.object({ op: z.literal("start"), id, exam: z.uuid(), version: z.number().int().min(1) }).strict(),
  z.object({ op: z.literal("answer"), id, run: z.uuid(), answers }).strict(),
  z.object({ op: z.literal("finish"), id, run: z.uuid(), answers }).strict(),
  z
    .object({
      op: z.literal("label"),
      id,
      run: z.uuid(),
      question: z.uuid(),
      label: z.enum(["knowledge", "reading", "slip", "time", "none"]),
    })
    .strict(),
]);
export type ExamInput = z.infer<typeof examInput>;

// The answer key stays on the server until the run is finished.
type Stored = MockRun & {
  key: Record<string, { answer: string; explanation: string }>;
};
function open({ value, ...doc }: Doc<Stored>) {
  const { key: _, ...run } = value;
  void _;
  return { id: doc.key.slice(4), version: doc.version, ...run };
}
export type OpenRun = ReturnType<typeof open>;

export function drawQuestions(
  value: Blueprint,
  catalog: Catalog,
  seed: string,
): Pick<Stored, "questions" | "key"> {
  const byTopic = new Map(catalog.entries.map((e) => [e.lesson.item.id, e]));
  const questions: Stored["questions"] = [];
  const key: Stored["key"] = {};
  const used = new Set<string>();
  for (const part of value.parts) {
    const pool = part.topics.flatMap((t) => {
      const entry = byTopic.get(t);
      // A mock exam only has questions with choices that need no sound.
      return entry
        ? questionsOf(entry.lesson)
            .filter((q) => q.type !== "fill" && !q.listen && !used.has(q.id))
            .flatMap((q) => {
              const key = keyOf(entry, q.id);
              return key ? [{ topicId: entry.lesson.item.id, q, answer: key }] : [];
            })
        : [];
    });
    for (const { topicId, q, answer } of shuffle(pool, seed + part.id).slice(0, part.questions)) {
      used.add(q.id);
      const own = randomUUID();
      questions.push({
        id: own,
        topicId,
        quizId: q.id,
        version: q.version,
        partId: part.id,
        prompt: q.prompt,
        choices: q.choices,
      });
      key[own] = answer;
    }
  }
  return { questions, key };
}

// Only answers the server received before its own deadline count.
export function finish(
  run: Stored,
  given: Record<string, string>,
  now: Date,
): Stored {
  if (run.result) return run;
  const timedOut = now.getTime() > Date.parse(run.deadline);
  const final = timedOut ? run.answers : accept(run, given);
  const { score, parts } = scoreRun({ ...run, answers: final }, run.key);
  return {
    ...run,
    answers: final,
    result: {
      finishedAt: timedOut ? run.deadline : now.toISOString(),
      timedOut,
      score,
      parts,
      key: run.key,
    },
  };
}
export function accept(run: Stored, given: Record<string, string>) {
  const next = { ...run.answers };
  for (const [q, choice] of Object.entries(given)) {
    const question = run.questions.find((x) => x.id === q);
    if (!question?.choices.includes(choice))
      throw new StudyError("Lựa chọn không có trong đề.");
    next[q] = choice;
  }
  return next;
}

// Only the choices that changed are stored, so a long exam does not copy itself every time.
async function received(actor: Actor, runId: string, run: Stored) {
  const saved = await docVersions<Record<string, string>>(
    actor,
    "choice:" + runId,
    5000,
  );
  const late = Date.parse(run.deadline);
  return Object.assign(
    { ...run.answers },
    ...saved.filter((d) => Date.parse(d.at) <= late).map((d) => d.value).reverse(),
  ) as Record<string, string>;
}
async function load(actor: Actor, runId: string): Promise<Doc<Stored>> {
  const doc = await latestDoc<Stored>(actor, "run:" + runId);
  if (!doc) throw new StudyError("Không tìm thấy lượt thi.", 404);
  if (doc.value.result) return doc;
  const answers = await received(actor, runId, doc.value);
  return { ...doc, value: { ...doc.value, answers } };
}
// Another tab may write in between: read again and repeat.
async function retry<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; ++attempt)
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof StudyError && e.status === 409) || attempt > 3)
        throw e;
    }
}
const close = (
  actor: Actor,
  runId: string,
  given: Record<string, string>,
  now: Date,
  op: { id: string } = { id: randomUUID() },
) =>
  retry(async () => {
    const doc = await load(actor, runId);
    // A finished run has one score. Handing in again returns it.
    if (doc.value.result) return doc;
    return saveDoc<Stored>(
      actor,
      doc.key,
      { id: op.id, baseVersion: doc.version },
      () => finish(doc.value, given, now),
      op,
    );
  });

export async function saveExam(actor: Actor, input: ExamInput) {
  const now = new Date();
  switch (input.op) {
    case "blueprint": {
      const { entries } = await studyCatalog(actor);
      const issues = checkBlueprint(
        input.value,
        entries.map((e) => e.lesson.item),
      );
      if (issues.length) throw new StudyError(issues[0]);
      const { key, version, at, value } = await saveDoc<Blueprint>(
        actor,
        "exam:" + input.key,
        input,
        () => input.value,
      );
      return { key: key.slice(5), version, at, value };
    }
    case "start": {
      const doc = (await docVersions<Blueprint>(actor, "exam:" + input.exam)).find(
        (d) => d.version === input.version,
      );
      if (!doc) throw new StudyError("Không tìm thấy đề cương.", 404);
      const catalog = await studyCatalog(actor);
      const drawn = drawQuestions(doc.value, catalog, input.id);
      if (!drawn.questions.length)
        throw new StudyError("Các phần của đề cương chưa có câu trắc nghiệm.");
      return open(
        await saveDoc<Stored>(
          actor,
          "run:" + input.id,
          { id: input.id, baseVersion: 0 },
          () => ({
            examKey: input.exam,
            examVersion: doc.version,
            name: doc.value.name,
            digest: catalog.digest,
            startedAt: now.toISOString(),
            deadline: new Date(
              now.getTime() + doc.value.minutes * 60_000,
            ).toISOString(),
            parts: doc.value.parts.map(({ id, name, weight, required }) => ({
              id,
              name,
              weight,
              required,
            })),
            answers: {},
            ...drawn,
          }),
          input,
        ),
      );
    }
    case "answer": {
      const doc = await load(actor, input.run);
      if (doc.value.result) return open(doc);
      // Too late: the run closes with what was received in time.
      if (now.getTime() > Date.parse(doc.value.deadline))
        return open(await close(actor, input.run, {}, now));
      const next = accept(doc.value, input.answers);
      const key = "choice:" + input.run;
      await retry(async () =>
        saveDoc(
          actor,
          key,
          {
            id: input.id,
            baseVersion: (await latestDoc(actor, key))?.version ?? 0,
          },
          () => input.answers,
          input,
        ),
      );
      return open({ ...doc, value: { ...doc.value, answers: next } });
    }
    case "finish":
      return open(await close(actor, input.run, input.answers, now, input));
    case "label":
      return open(
        await retry(async () => {
          const doc = await load(actor, input.run);
          const { value } = doc;
          if (!value.result) throw new StudyError("Hãy nộp bài trước.");
          if (!value.questions.some((q) => q.id === input.question))
            throw new StudyError("Câu này không có trong đề.");
          return saveDoc<Stored>(
            actor,
            doc.key,
            { id: input.id, baseVersion: doc.version },
            () => ({
              ...value,
              labels: { ...value.labels, [input.question]: input.label },
            }),
            input,
          );
        }),
      );
  }
}

// Closes a run whose time ran out while the app was shut.
const settle = async (actor: Actor, doc: Doc<Stored>) =>
  doc.value.result || Date.now() <= Date.parse(doc.value.deadline)
    ? doc
    : close(actor, doc.key.slice(4), {}, new Date());
export async function readRun(actor: Actor, runId: string) {
  if (!id.safeParse(runId).success)
    throw new StudyError("Không tìm thấy lượt thi.", 404);
  return open(await settle(actor, await load(actor, runId)));
}
export async function listExams(actor: Actor) {
  const docs = await listDocs<Blueprint>(actor, "exam");
  return docs.map(({ key, version, at, value }) => ({
    key: key.slice(5),
    version,
    at,
    value,
  }));
}
export async function listRuns(actor: Actor): Promise<RunSummary[]> {
  const docs = await Promise.all(
    (await listDocs<Stored>(actor, "run")).map((d) => settle(actor, d)),
  );
  return docs
    .map(({ key, version, value: v }) => ({
      id: key.slice(4),
      version,
      examKey: v.examKey,
      examVersion: v.examVersion,
      name: v.name,
      startedAt: v.startedAt,
      deadline: v.deadline,
      total: v.questions.length,
      ...(v.result && {
        finishedAt: v.result.finishedAt,
        score: v.result.score,
        wrong: v.result.parts.reduce((n, p) => n + p.total - p.correct, 0),
      }),
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "../lib/db";
import { compile } from "../lib/study/content";
import { drawQuestions } from "../lib/study/exam-store";
import { grade, keyOf, replay, submission, type Catalog } from "../lib/study/logic";
import { advance, report, sessions, startSession, weakCards } from "../lib/study/practice";
import { buildReport } from "../lib/study/report";
import { buildDeck } from "../lib/study/review";
import { buildAgenda } from "../lib/study/schedule";
import { emptyPlan } from "../lib/study/plan";
import { historyFor, submit } from "../lib/study/store";
import { lostAnswers } from "../lib/study/sync";
import { cardsOf, questionsOf, type Dashboard, type Receipt } from "../lib/study/types";
import { startDatabase } from "./account/database";

// Invented content: one lesson as before, one with two cards and three questions.
const work = mkdtempSync(path.join(tmpdir(), "study-multi-"));
const common = { schemaVersion: 1, version: 1, lang: "vi", level: "beginner", source: "self", reviewedAt: "2026-12-26", status: "published", tags: ["thu"] };
const doc = (meta: Record<string, unknown>) =>
  "---\n" + Object.entries({ ...common, ...meta }).map(([k, v]) => k + ": " + JSON.stringify(v)).join("\n") + `\n---\n\n# ${meta.title}\n\nNội dung thử.\n`;
const topic = (id: string) => ({ id, kind: "topic", title: "Bài " + id, prerequisites: [], goalKeys: [], minutes: 5 });
const vocab = (id: string, topicId: string, term: string) => ({ id, topicId, kind: "vocabulary", title: term, term, meaning: "nghĩa " + term, context: "Câu có " + term });
const quiz = (id: string, topicId: string, answer: string) => ({ id, topicId, kind: "quiz", title: id, prompt: "Hỏi " + id, choices: ["A", "B", "C"], answer, explanation: "vì " + answer });
function kho(name: string, files: Record<string, unknown>[]) {
  const dir = path.join(work, name, "examples");
  mkdirSync(dir, { recursive: true });
  files.forEach((f, i) => writeFileSync(path.join(dir, i + ".md"), doc(f)));
  return compile(path.join(work, name), true);
}
const old = [topic("topic-cu"), vocab("vocab-cu", "topic-cu", "kho"), quiz("quiz-cu", "topic-cu", "A")];
// Written in a mixed order: the parts are sorted by ID.
const many = (last = "C", version = 1) => [
  topic("topic-moi"), vocab("vocab-lifo", "topic-moi", "LIFO"), vocab("vocab-fifo", "topic-moi", "FIFO"),
  { ...quiz("quiz-c", "topic-moi", last), version }, quiz("quiz-a", "topic-moi", "A"), quiz("quiz-b", "topic-moi", "B"),
];
const catalog = kho("v1", [...old, ...many()]);
const changed = kho("v2", [...old, ...many("B", 2)]);
const entry = (c: Catalog, id: string) => c.entries.find((e) => e.lesson.item.id === id)!;
const send = (extra: Record<string, unknown>) => submission.parse({ id: randomUUID(), topicId: "topic-moi", digest: catalog.digest, ...extra });

const owner = "owner-multi", actor = { demo: false as const, owner };
let db: ReturnType<typeof createClient>;
before(async () => {
  db = createClient(await startDatabase());
  (globalThis as unknown as { base: typeof db }).base = db;
  await db.user.create({ data: { id: owner, email: "multi@example.test", name: owner, emailVerified: true } });
  await publish(catalog);
});
after(async () => {
  await db.$disconnect();
  rmSync(work, { recursive: true, force: true });
  setImmediate(() => process.exit());
});
async function publish(c: Catalog) {
  await db.studyEdition.createMany({ data: [{ digest: c.digest, catalog: JSON.parse(JSON.stringify(c)) }], skipDuplicates: true });
  await db.studyPointer.upsert({ where: { id: "main" }, update: { digest: c.digest }, create: { id: "main", digest: c.digest } });
}

test("Nhiều thẻ, nhiều câu · Bài cũ giữ nguyên dạng, bài mới có đủ thẻ và câu theo ID", () => {
  const { lesson, key, keys } = entry(catalog, "topic-cu");
  assert.deepEqual([lesson.cards, lesson.questions, lesson.item.cardIds, lesson.item.questionCount, keys], [undefined, undefined, undefined, undefined, undefined]);
  assert.deepEqual([lesson.card!.id, lesson.question!.id, key!.answer], ["vocab-cu", "quiz-cu", "A"]);
  const next = entry(catalog, "topic-moi");
  assert.deepEqual(cardsOf(next.lesson).map((c) => c.id), ["vocab-fifo", "vocab-lifo"]);
  assert.deepEqual(questionsOf(next.lesson).map((q) => keyOf(next, q.id)!.answer), ["A", "B", "C"]);
  assert.deepEqual([next.lesson.card!.id, next.lesson.item.cardIds, next.lesson.item.terms, next.lesson.item.questionCount], ["vocab-fifo", ["vocab-fifo", "vocab-lifo"], ["FIFO", "LIFO"], 3]);
  // The answers never travel with the lesson.
  assert.ok(!JSON.stringify(next.lesson).includes("vì "));
});

test("Nhiều câu · Chấm đúng câu đã chọn, từ chối câu của bài khác", () => {
  for (const [questionId, answer] of [["quiz-a", "A"], ["quiz-b", "B"], ["quiz-c", "C"]]) {
    const r = grade(catalog, send({ kind: "quiz", questionId, response: "C" }), true);
    assert.deepEqual([r.questionId, r.correct, r.answer], [questionId, answer === "C", answer]);
  }
  assert.throws(() => grade(catalog, send({ kind: "quiz", questionId: "quiz-cu", response: "A" }), true), /không còn trong bài/);
  assert.throws(() => grade(catalog, send({ kind: "recall", cardId: "vocab-cu", response: "remember" }), true), /không còn trong bài/);
  assert.equal(submission.safeParse({ ...send({ kind: "quiz", response: "A" }), cardId: "vocab-fifo" }).success, false);
  assert.equal(submission.safeParse({ ...send({ kind: "complete" }), questionId: "quiz-a" }).success, false);
});

test("Gửi lại · Biên nhận cũ và mới so đúng từng trường, khác thẻ hoặc câu thì bị từ chối", () => {
  const plain = send({ topicId: "topic-cu", kind: "recall", response: "remember" });
  // As stored before this change: the server added the card, nothing says who named it.
  const { named: _, ...receipt } = grade(catalog, plain, true);
  void _;
  assert.equal(receipt.cardId, "vocab-cu");
  assert.equal(replay(receipt, plain), receipt);
  assert.throws(() => replay(receipt, { ...plain, cardId: "vocab-cu" }), { status: 409 });
  const named = send({ kind: "recall", cardId: "vocab-lifo", response: "forget" });
  const saved = grade(catalog, named, true);
  assert.equal(replay(saved, named), saved);
  for (const cardId of [undefined, "vocab-fifo"]) assert.throws(() => replay(saved, { ...named, cardId }), { status: 409 });
  const quizzed = send({ kind: "quiz", questionId: "quiz-b", response: "B" });
  const answered = grade(catalog, quizzed, true);
  assert.equal(replay(answered, quizzed), answered);
  for (const questionId of [undefined, "quiz-a"]) assert.throws(() => replay(answered, { ...quizzed, questionId }), { status: 409 });
  // Rebuilt from receipts after a restore: exactly what was sent.
  const [a, b, c] = lostAnswers([receipt, saved, answered], []);
  assert.equal("cardId" in a, false);
  assert.deepEqual([b, c].map((x) => [x.cardId, x.questionId]).sort(), [[undefined, "quiz-b"], ["vocab-lifo", undefined]].sort());
});

const at = (n: number) => new Date(Date.parse("2026-12-20T02:00:00Z") + n * 60_000).toISOString();
test("Nhiều thẻ · Hai lịch ôn riêng, một việc trong lịch ngày, gõ theo từng thẻ", () => {
  const items = catalog.entries.map((e) => e.lesson.item);
  const events: Receipt[] = [];
  const add = (n: number, extra: Record<string, unknown>) => {
    const r = grade(catalog, send({ occurredAt: at(n), ...extra }), true);
    events.unshift(r);
    return r;
  };
  add(0, { kind: "complete" });
  add(1, { kind: "recall", cardId: "vocab-fifo", response: "remember" });
  add(2, { kind: "recall", cardId: "vocab-lifo", response: "forget" });
  add(1441, { kind: "recall", cardId: "vocab-fifo", response: "remember" });
  const states = () => {
    const { due, fresh, later } = buildDeck(items, events, "2026-12-22", "Asia/Ho_Chi_Minh");
    return [...due, ...fresh, ...later].map((d) => [d.term, d.state?.streak, d.state?.dueOn]);
  };
  assert.deepEqual(states(), [["LIFO", 0, "2026-12-21"], ["FIFO", 2, "2026-12-24"]]);
  const { agenda } = buildAgenda({ plan: { ...emptyPlan, budget: [60, 60, 60, 60, 60, 60, 60] }, items, events, today: "2026-12-30", timezone: "Asia/Ho_Chi_Minh" });
  assert.deepEqual(agenda.items.map((i) => [i.kind, i.id, i.minutes]), [["review", "topic-moi", 6]]);

  const session = randomUUID();
  const topics = ["topic-moi", "topic-moi"], cards = ["vocab-fifo", "vocab-lifo"];
  let state = startSession(session, "recall", topics, false, at(2000), cards);
  const first = state.queue[0].cardId!;
  const other = cards.find((c) => c !== first)!;
  const type = (n: number, cardId: string, phase: string, response: string) => {
    const r = add(n, { kind: "practice", cardId, response, practice: { session, mode: "recall", phase, hinted: false, ms: 900, ...(n === 2000 ? { start: { topics, cards, copy: false } } : {}) } });
    state = advance(state, r);
  };
  type(2000, first, "test", "sai");
  assert.equal(state.correcting, first);
  type(2001, first, "correction", first === "vocab-fifo" ? "FIFO" : "LIFO");
  assert.equal(state.queue[0].cardId, other);
  type(2002, other, "test", other === "vocab-fifo" ? "FIFO" : "LIFO");
  assert.deepEqual(sessions(events)[0].queue, state.queue);
  assert.deepEqual([report(state, false).tested, report(state, false).hard], [2, [first]]);
  assert.deepEqual([...weakCards(events)], [first]);
  assert.equal(states().length, 2);
  assert.throws(() => send({ kind: "practice", response: "x", practice: { session, mode: "recall", phase: "test", hinted: false, ms: 1, start: { topics, cards: ["vocab-fifo"], copy: false } } }));
});

test("Nhiều câu · Báo cáo tính lần đầu theo từng câu, đề thi lấy đủ câu và không lặp", () => {
  const quizOf = (n: number, questionId: string, response: string) => grade(catalog, send({ kind: "quiz", occurredAt: at(n), questionId, response }), true);
  const events = [quizOf(1, "quiz-a", "B"), quizOf(2, "quiz-b", "B"), quizOf(3, "quiz-a", "A")].reverse();
  const data = { items: catalog.entries.map((e) => e.lesson.item), events, timezone: "Asia/Ho_Chi_Minh", today: "2026-12-22", rules: {}, words: [] } as unknown as Dashboard;
  const r = buildReport(data, ["topic-moi"], "0000-00-00", "2026-12-22");
  assert.deepEqual([r.quizFirst, r.quizAgain], [{ value: 1, total: 2 }, { value: 1, total: 1 }]);
  const part = { id: randomUUID(), name: "P", weight: 100, required: true, topics: ["topic-cu", "topic-moi"], questions: 10 };
  const drawn = drawQuestions({ parts: [part, { ...part, id: randomUUID() }] } as never, catalog, "seed");
  assert.deepEqual(drawn.questions.map((q) => q.quizId).sort(), ["quiz-a", "quiz-b", "quiz-c", "quiz-cu"]);
  for (const q of drawn.questions) assert.equal(drawn.key[q.id].answer, q.quizId === "quiz-cu" ? "A" : q.quizId.at(-1)!.toUpperCase());
});

test("DB thử · Luyện chủ đề chỉ mở đúng thẻ đã gõ và giữ bài chưa đọc", async () => {
  const learner = { demo: false as const, owner: "topic-learner" };
  await db.user.create({ data: { id: learner.owner, email: "topic@example.test", name: "Learner", emailVerified: true } });
  const cardId = "vocab-lifo";
  const first = send({
    kind: "practice", cardId, response: "sai",
    practice: {
      session: randomUUID(), mode: "topic", phase: "copy", hinted: false, ms: 500,
      start: { topics: ["topic-moi", "topic-moi"], cards: [cardId, "vocab-fifo"], copy: true },
    },
  });
  const result = await submit(learner, first);
  assert.equal(result.correct, false);
  assert.deepEqual(await submit(learner, first), result);
  const items = catalog.entries.map((e) => e.lesson.item);
  const events = await historyFor(learner);
  assert.equal(events.length, 1);
  const { fresh } = buildDeck(items, events, "2026-12-27", "Asia/Ho_Chi_Minh");
  assert.deepEqual(fresh.map((d) => d.term), ["LIFO"]);
  const recall = (cardId: string) => send({ kind: "recall", cardId, response: "remember" });
  await assert.rejects(submit(learner, recall("vocab-fifo")), /đã đọc/);
  await assert.rejects(submit(learner, send({ kind: "quiz", response: "A" })), /đã đọc/);
  await submit(learner, recall(cardId));
  await submit(learner, send({ kind: "complete" }));
  const deck = buildDeck(items, await historyFor(learner), "2000-01-01", "Asia/Ho_Chi_Minh");
  assert.deepEqual(deck.fresh.map((d) => d.term), ["FIFO"]);
  assert.deepEqual(deck.later.map((d) => d.term), ["LIFO"]);
});

test("DB thử · Mọi chế độ gõ chạy được khi chưa đọc bài, chỉ mở thẻ đã gõ", async () => {
  const learner = { demo: false as const, owner: "mode-learner" };
  await db.user.create({ data: { id: learner.owner, email: "mode@example.test", name: "Learner", emailVerified: true } });
  const type = (mode: string, phase: string, cardId?: string) => send({
    kind: "practice", ...(cardId ? { cardId } : {}), response: "LIFO",
    practice: { session: randomUUID(), mode, phase, hinted: false, ms: 500 },
  });
  await assert.rejects(submit(learner, type("recall", "test")), /đã đọc/);
  assert.equal((await submit(learner, type("copy", "copy", "vocab-lifo"))).correct, true);
  assert.equal((await submit(learner, type("recall", "test", "vocab-lifo"))).correct, true);
  const items = catalog.entries.map((e) => e.lesson.item);
  const { due, fresh, later } = buildDeck(items, await historyFor(learner), "2026-12-27", "Asia/Ho_Chi_Minh");
  assert.deepEqual([due.length, fresh.map((d) => d.term), later.length], [0, ["LIFO"], 0]);
  await assert.rejects(submit(learner, send({ kind: "recall", cardId: "vocab-fifo", response: "remember" })), /đã đọc/);
  await submit(learner, send({ kind: "recall", cardId: "vocab-lifo", response: "remember" }));
});

test("DB thử · Trả lời câu cuối khi mất mạng, bài đổi đáp án, gửi lại cả lượt cũ lẫn mới", async () => {
  const say = (extra: Record<string, unknown>) => send({ occurredAt: at(10), ...extra });
  const done = [say({ kind: "complete" }), say({ kind: "complete", topicId: "topic-cu" })];
  const named = say({ kind: "quiz", questionId: "quiz-c", response: "C" });
  const plain = say({ kind: "quiz", topicId: "topic-cu", response: "A" });
  const recalls = ["vocab-fifo", "vocab-lifo"].map((cardId) => say({ kind: "recall", cardId, response: "remember" }));
  for (const d of done) await submit(actor, d);
  await publish(changed);
  // Two parallel sends and one later retry are still one row, graded with the version that was open.
  const results = await Promise.all([named, named, plain, ...recalls].map((x) => submit(actor, x)));
  assert.deepEqual([results[0].correct, results[0].answer, results[0].version, results[0].questionId], [true, "C", 1, "quiz-c"]);
  assert.equal(results[2].correct, true);
  assert.deepEqual(await submit(actor, named), results[0]);
  await assert.rejects(submit(actor, { ...named, questionId: "quiz-a" }), { status: 409 });
  const fresh = submission.parse({ ...named, id: randomUUID(), digest: changed.digest });
  assert.deepEqual([(await submit(actor, fresh)).correct, (await submit(actor, fresh)).version], [false, 2]);
  const events = await historyFor(actor);
  assert.equal(events.length, 7);
  const { later } = buildDeck(changed.entries.map((e) => e.lesson.item), events, "2026-12-20", "Asia/Ho_Chi_Minh");
  assert.deepEqual(later.map((d) => [d.cardId, d.state!.dueOn]), [["vocab-fifo", "2026-12-21"], ["vocab-lifo", "2026-12-21"]]);
  // A page from before this change would move the wrong card.
  const target = events.find((e) => e.cardId === "vocab-lifo")!;
  await assert.rejects(submit(actor, submission.parse({ id: randomUUID(), topicId: "topic-moi", digest: changed.digest, kind: "recall", response: "forget", replaces: target.id })), /thẻ khác/);
});

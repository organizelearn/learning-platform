import assert from "node:assert/strict";
import test from "node:test";
import { buildSmartFlow, lessonAfter, nextLesson } from "../lib/study/session-flow";
import type { Plan } from "../lib/study/plan";
import type { Dashboard, Receipt, Summary, Track } from "../lib/study/types";

const today = "2026-12-27";
const lesson = (id: string, track: Track = "TOEIC", more: Partial<Summary> = {}): Summary => ({
  id, title: "Bài " + id, track, level: "225", number: 1, keyword: id, minutes: 12, version: 1, quiz: true, revision: "r1", cardId: "card-" + id, ...more,
});
let n = 0;
const event = (topicId: string, day: string, more: Partial<Receipt>): Receipt => ({
  id: "e" + ++n, topicId, digest: "d", kind: "complete", title: topicId, track: "TOEIC", version: 1, revision: "r1", at: day + "T03:00:00.000Z", ...more,
});
// Newest first, like the server sends them.
const board = (items: Summary[], events: Receipt[], more: Partial<Dashboard> = {}) => ({
  items, events: [...events].sort((a, b) => b.at.localeCompare(a.at)), words: [], rules: {}, today, timezone: "Asia/Ho_Chi_Minh", plan: null, ...more,
}) as unknown as Dashboard;
const learned = (id: string) => [
  event(id, "2026-12-10", {}),
  event(id, "2026-12-11", { kind: "recall", response: "remember", cardId: "card-" + id }),
];
const planned = (topics: string[], minutes: number) => ({
  id: "p", version: 1, op: "save", at: "",
  plan: { goals: [], budget: Array(7).fill(minutes), steps: topics.map((topicId) => ({ topicId, goalIds: [], minutes: 12, locked: false })) } as Plan,
}) as Dashboard["plan"];

test("Phiên hôm nay · Đủ ba chặng: ôn thẻ, sửa lỗi, bài mới", () => {
  const items = ["a", "b", "c"].map((id) => lesson(id));
  const data = board(items, [...learned("a"), ...learned("b"), event("b", "2026-12-20", { kind: "quiz", questionId: "q-b", correct: false, skill: "grammar" })]);
  const flow = buildSmartFlow(data);
  assert.deepEqual(flow.steps.map((s) => s.kind), ["review", "mistakes", "lesson"]);
  const [review, wrong, next] = flow.steps;
  assert.ok(review.kind === "review" && wrong.kind === "mistakes" && next.kind === "lesson");
  assert.deepEqual([review.cardIds, review.totalDue, review.minutes], [["card-a", "card-b"], 2, 1]);
  assert.deepEqual([wrong.lang, wrong.questions, wrong.cardIds, wrong.minutes], ["en", [{ topicId: "b", id: "q-b", kind: "grammar" }], [], 2]);
  assert.deepEqual([next.item.id, next.fromPlan, next.minutes], ["c", false, 12]);
  assert.equal(flow.totalMinutes, 15);
  assert.equal(flow.budgetMinutes, 20);
  assert.equal(flow.summary, "2 thẻ ôn · 1 lỗi cần sửa · 1 bài mới");
  assert.deepEqual(buildSmartFlow(data), flow);
});

test("Phiên hôm nay · Người mới chỉ có bài đầu tiên", () => {
  const flow = buildSmartFlow(board([lesson("a"), lesson("b")], []));
  assert.deepEqual(flow.steps.map((s) => s.kind === "lesson" && s.item.id), ["a"]);
  assert.equal(flow.summary, "1 bài mới");
});

test("Phiên hôm nay · Thẻ đến hạn bị cắt theo quỹ phút, tối thiểu 5 và tối đa 15", () => {
  const items = Array.from({ length: 30 }, (_, i) => lesson("t" + String(i).padStart(2, "0")));
  const data = board(items, items.flatMap((i) => learned(i.id)));
  const count = (minutes?: number) => {
    const [step] = buildSmartFlow(data, minutes).steps;
    assert.ok(step.kind === "review" && step.totalDue === 30);
    return step.cardIds.length;
  };
  assert.deepEqual([count(1), count(5), count(10), count(), count(60)], [5, 5, 8, 15, 15]);
  // Zero is chosen on purpose, so the day stays free.
  assert.deepEqual(buildSmartFlow(data, 0).steps, []);
  assert.deepEqual(buildSmartFlow({ ...data, plan: planned([], 0) }).steps, []);
  assert.equal(buildSmartFlow({ ...data, plan: planned([], 2) }).budgetMinutes, 5);
});

test("Phiên hôm nay · Học hết thì không còn chặng nào", () => {
  const flow = buildSmartFlow(board([lesson("a")], [event("a", today, {}), event("a", today, { kind: "recall", response: "remember", cardId: "card-a" })]));
  assert.deepEqual(flow, { steps: [], totalMinutes: 0, budgetMinutes: 20, summary: "Hôm nay bạn đã hoàn thành tất cả mục tiêu." });
});

test("Phiên hôm nay · Tối đa 5 lỗi, câu trước thẻ, thẻ đang ôn không lặp lại, theo ngôn ngữ vừa học", () => {
  const items = [lesson("a"), lesson("b"), lesson("h", "HSK")];
  const typed = (id: string, track: Track, day: string) =>
    event(id, day, { kind: "practice", track, cardId: "card-" + id, correct: false, practice: { session: "s" + id, mode: "recall", phase: "test", hinted: false, ms: 1, start: { topics: [id], cards: ["card-" + id], copy: false } } });
  const quiz = [1, 2, 3, 4].map((q) => event("a", "2026-12-20", { kind: "quiz", questionId: "q" + q, correct: false }));
  const events = [...learned("a"), event("b", today, {}), event("h", "2026-12-12", {}), typed("a", "TOEIC", "2026-12-21"), typed("b", "TOEIC", "2026-12-22"), typed("h", "HSK", "2026-12-23"), ...quiz];
  const step = (list: Receipt[]) => buildSmartFlow(board(items, list)).steps.find((s) => s.kind === "mistakes");
  const english = step(events);
  assert.ok(english?.kind === "mistakes");
  assert.deepEqual([english.lang, english.questions.length, english.cardIds], ["en", 4, ["card-b"]]);
  const chinese = step([...events, event("h", today + "T09", {})].map((e, i, all) => (i === all.length - 1 ? { ...e, at: today + "T09:00:00.000Z" } : e)));
  assert.ok(chinese?.kind === "mistakes");
  assert.deepEqual([chinese.lang, chinese.cardIds], ["zh", ["card-h"]]);
});

test("Bài tiếp theo · Theo lộ trình, rồi cùng chương trình, bỏ bài còn thiếu bài trước", () => {
  const items = [lesson("a"), lesson("b", "TOEIC", { prerequisites: ["c"] }), lesson("c"), lesson("x", "IELTS"), lesson("y", "IELTS")];
  assert.equal(nextLesson(board(items, [event("a", today, {})]))?.item.id, "c");
  assert.deepEqual(nextLesson(board(items, [event("a", today, {})], { plan: planned(["a", "y", "x"], 30) })), { item: items[4], fromPlan: true });
  const plan = { plan: planned(["y", "a", "x"], 30) };
  assert.equal(lessonAfter(board(items, [], plan), items[0], true)?.id, "x");
  assert.equal(lessonAfter(board(items, [], plan), items[0], false)?.id, "b");
  // The end of a programme goes back to what was skipped, then on to another programme.
  assert.equal(lessonAfter(board(items, [event("x", today, {})]), items[4], false)?.id, "a");
  assert.equal(lessonAfter(board(items, []), items[4], false)?.id, "x");
  assert.equal(lessonAfter(board([items[0]], []), items[0], false), undefined);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { compile } from "../lib/study/content";
import {
  addGoal,
  addTopics,
  applyPath,
  checkPlan,
  describeChanges,
  emptyPlan,
  nextStep,
  pathUpdate,
  removeGoal,
  titles,
  type Goal,
  type Path,
  type Plan,
  type PlanInput,
} from "../lib/study/plan";
import { buildPlan, planInput } from "../lib/study/plan-store";
import type { Receipt, Summary } from "../lib/study/types";

const today = "2026-12-26";
const topic = (id: string, prerequisites: string[] = []): Summary => ({
  id: "topic-" + id,
  title: id.toUpperCase(),
  track: "HSK",
  level: "1",
  number: 1,
  keyword: id,
  minutes: 30,
  version: 1,
  quiz: false,
  revision: "r1",
  prerequisites: prerequisites.map((p) => "topic-" + p),
});
// B needs A. C and D stand alone.
const items = [topic("a"), topic("b", ["a"]), topic("c"), topic("d")];
const path: Path = {
  id: "path-demo",
  version: 1,
  title: "Mẫu",
  track: "HSK",
  level: "1",
  topics: ["topic-a", "topic-b", "topic-c"],
  skipped: [],
};
const goal = (name: string, extra: Partial<Goal> = {}): Goal => ({
  id: randomUUID(),
  name,
  type: "language",
  priority: 2,
  ...extra,
});
const one = goal("Một"),
  two = goal("Hai");
const base = addGoal(emptyPlan, one, path, items);
const ids = (p: Plan) => p.steps.map((s) => s.topicId.slice(6)).join("");
const order = (p: Plan, letters: string): Plan => ({
  ...p,
  steps: [...letters].map(
    (x) => p.steps.find((s) => s.topicId === "topic-" + x)!,
  ),
});
const patch = (p: Plan, x: string, change: Partial<Plan["steps"][number]>) => ({
  ...p,
  steps: p.steps.map((s) =>
    s.topicId === "topic-" + x ? { ...s, ...change } : s,
  ),
});
const events: Receipt[] = [];
function save(current: Plan, plan: Plan, unlocked: string[] = []) {
  const input = { op: "save", id: randomUUID(), baseVersion: 1, plan, unlocked };
  return buildPlan(
    planInput.parse(input) as PlanInput,
    current,
    undefined,
    items,
    events,
    today,
  );
}
const title = titles(items);

test("TC-10 · Hai mục tiêu dùng chung một bài, chặn đảo tiên quyết, mẫu không đổi", () => {
  const original = structuredClone(path);
  const shared = addGoal(base, two, { ...path, topics: ["topic-c", "topic-d"] }, items);
  assert.equal(ids(shared), "abcd");
  assert.deepEqual(shared.steps[2].goalIds, [one.id, two.id]);
  const saved = save(emptyPlan, shared);
  const locked = save(saved, patch(saved, "c", { locked: true }));
  const raised = save(locked, {
    ...locked,
    goals: locked.goals.map((g) => (g.id === two.id ? { ...g, priority: 3 } : g)),
  });
  assert.equal(raised.goals[1].priority, 3);
  assert.throws(() => save(raised, order(raised, "bacd")), /“A” phải đứng trước “B”/);
  assert.equal(ids(raised), "abcd");
  assert.deepEqual(path, original);
  // Dropping one goal keeps the topic the other goal still uses.
  assert.equal(ids(removeGoal(shared, one.id)), "cd");
});
test("Khóa giữ vị trí, ngày và phút cho đến khi mở khóa rõ ràng", () => {
  const start = addTopics(base, one.id, ["topic-d"], items);
  const locked = save(emptyPlan, patch(start, "c", { locked: true }));
  assert.throws(() => save(locked, order(locked, "abdc")), /đang khóa/);
  assert.throws(() => save(locked, order(locked, "cabd")), /đang khóa/);
  assert.throws(() => save(locked, patch(locked, "c", { minutes: 5 })), /đang khóa/);
  assert.throws(() => save(locked, patch(locked, "c", { locked: false })), /đang khóa/);
  assert.throws(() => save(locked, order(locked, "abd")), /đang khóa/);
  // Changes that do not cross the locked step are fine.
  assert.equal(ids(save(locked, order(locked, "abc"))), "abc");
  assert.equal(ids(save(locked, order(locked, "abdc"), ["topic-c"])), "abdc");
});
test("Nêu bài tiên quyết thiếu, bài lặp, bài lạ, bài không mục tiêu", () => {
  assert.throws(() => save(emptyPlan, order(base, "bc")), /cần học “A” trước/);
  assert.throws(() => save(emptyPlan, order(base, "abcc")), /đã có trong lộ trình/);
  assert.throws(() => save(emptyPlan, patch(base, "c", { goalIds: [] })), /mục tiêu/);
  assert.throws(
    () => save(emptyPlan, addTopics(base, one.id, ["topic-x"], items)),
    /Không tìm thấy/,
  );
  assert.throws(
    () =>
      save(
        emptyPlan,
        patch(patch(base, "a", { date: "2026-12-30" }), "b", { date: "2026-12-29" }),
      ),
    /không được trước ngày học/,
  );
  const done = { kind: "complete", topicId: "topic-a", revision: "r1" } as Receipt;
  assert.deepEqual(checkPlan(order(base, "bc"), items, [done]), []);
  // A topic hidden after planning does not block other edits.
  const hidden = addTopics(base, one.id, ["topic-x"], items);
  assert.equal(ids(save(hidden, patch(hidden, "a", { minutes: 20 }))), "abcx");
});
test("Ngày thi chỉ đổi bằng thao tác riêng và không nhận ngày đã qua", () => {
  const exam = goal("Thi", { examDate: "2027-06-01" });
  const saved = save(emptyPlan, addGoal(emptyPlan, exam, undefined, items));
  const change = (examDate: string | null) =>
    buildPlan(
      { op: "exam", id: randomUUID(), baseVersion: 1, goalId: exam.id, examDate },
      saved,
      undefined,
      items,
      events,
      today,
    );
  assert.equal(change("2027-07-01").goals[0].examDate, "2027-07-01");
  assert.equal(change(null).goals[0].examDate, undefined);
  assert.throws(() => change("2026-12-25"), /đã qua/);
  assert.throws(() => change("2027-06-01"), /không có thay đổi/);
  const edited = { ...saved, goals: [{ ...exam, examDate: "2027-07-01" }] };
  assert.throws(() => save(saved, edited), /nút Đổi ngày thi/);
  const past = goal("Cũ", { examDate: "2026-01-01" });
  assert.throws(() => save(emptyPlan, addGoal(emptyPlan, past, undefined, items)), /đã qua/);
  // Restoring an older version keeps the current exam date.
  const moved = change("2027-07-01");
  const restored = buildPlan(
    { op: "restore", id: randomUUID(), baseVersion: 2, version: 1 },
    addGoal(moved, two, path, items),
    saved,
    items,
    events,
    today,
  );
  assert.equal(restored.goals.length, 1);
  assert.equal(restored.goals[0].examDate, "2027-07-01");
});
test("Mẫu đổi chỉ hiện đề nghị, chỉ áp dụng khi chọn", () => {
  assert.equal(pathUpdate(base.goals[0], [path]), undefined);
  const newer = { ...path, version: 2, topics: ["topic-a", "topic-b", "topic-d"] };
  const update = pathUpdate(base.goals[0], [newer])!;
  assert.deepEqual([update.added, update.removed], [["topic-d"], ["topic-c"]]);
  assert.equal(ids(base), "abc");
  assert.equal(ids(applyPath(base, one.id, update, true, items)), "abd");
  const kept = applyPath(base, one.id, update, false, items);
  assert.equal(ids(kept), "abc");
  assert.equal(pathUpdate(kept.goals[0], [newer]), undefined);
  const locked = patch(base, "c", { locked: true });
  assert.equal(ids(applyPath(locked, one.id, update, true, items)), "abcd");
});
test("Diff nêu đúng bài được chuyển, bài tiếp theo bỏ qua bài đã học", () => {
  const four = addTopics(base, one.id, ["topic-d"], items);
  assert.deepEqual(describeChanges(four, structuredClone(four), title), []);
  assert.deepEqual(describeChanges(four, order(four, "dabc"), title), [
    "Chuyển “D” tới vị trí 1",
  ]);
  assert.equal(nextStep(four, items, [])?.id, "topic-a");
  const done = { kind: "complete", topicId: "topic-a", revision: "r1" } as Receipt;
  assert.equal(nextStep(four, items, [done])?.id, "topic-b");
});
test("Từ chối dữ liệu lộ trình sai dạng", () => {
  const good = { op: "save", id: randomUUID(), baseVersion: 0, plan: base, unlocked: [] };
  assert.equal(planInput.safeParse(good).success, true);
  for (const bad of [
    { ...good, ownerId: "x" },
    { ...good, plan: { ...base, budget: [30] } },
    { ...good, plan: { ...base, budget: [1441, 0, 0, 0, 0, 0, 0] } },
    { ...good, plan: patch(base, "a", { minutes: 0 }) },
    { ...good, plan: patch(base, "a", { date: "2026-02-31" }) },
  ])
    assert.equal(planInput.safeParse(bad).success, false);
});
test("Kho thật có đủ 23 mẫu ngoại ngữ, mọi bài trong mẫu tồn tại, lab được nêu tên", () => {
  const root = resolve(process.env.STUDY_CONTENT_ROOT || "../kowledge-base");
  const { entries, paths = [] } = compile(root, true);
  const known = new Set(entries.map((e) => e.lesson.item.id));
  // Knowledge paths come and go with the subjects, so only the language levels are counted.
  assert.equal(paths.filter((p) => ["TOEIC", "IELTS", "HSK"].includes(p.track)).length, 23);
  for (const p of paths) assert.ok(p.topics.every((id) => known.has(id)), p.id);
  const fifo = paths.find((p) => p.track === "FIFO")!;
  assert.deepEqual(fifo.topics, ["topic-queue"]);
  assert.equal(fifo.skipped.length, 1);
});

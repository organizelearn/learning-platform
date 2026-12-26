import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Plan, PlanInput, Step } from "../lib/study/plan";
import { buildPlan } from "../lib/study/plan-store";
import { agendaKeys, buildAgenda, weekday } from "../lib/study/schedule";
import type { Receipt, Summary } from "../lib/study/types";

const today = "2026-12-28"; // Monday
const timezone = "Asia/Ho_Chi_Minh";
const items = ["a", "b1", "b2", "c", "d", "e"].map(
  (x): Summary => ({
    id: "topic-" + x,
    title: x.toUpperCase(),
    track: "TOEIC",
    level: "1",
    number: 1,
    keyword: x,
    minutes: 30,
    version: 1,
    quiz: false,
    revision: "r",
    cardId: "vocab-" + x,
    prerequisites: x === "e" ? ["topic-d"] : [],
  }),
);
const receipt = (topic: string, extra: Partial<Receipt>): Receipt =>
  ({
    id: randomUUID(),
    topicId: "topic-" + topic,
    revision: "r",
    at: "2026-12-20T03:00:00Z",
    ...extra,
  }) as Receipt;
// Two cards were read and forgotten last week: ten minutes of due review.
const events = ["b1", "b2"].flatMap((x) => [
  receipt(x, { kind: "complete" }),
  receipt(x, { kind: "recall", response: "forget", cardId: "vocab-" + x }),
]);
const goals = [3, 1].map((priority, i) => ({
  id: randomUUID(),
  name: "Mục tiêu " + i,
  type: "language" as const,
  priority: priority as 1 | 3,
}));
goals[0] = { ...goals[0], examDate: "2027-06-01" } as (typeof goals)[0];
const step = (x: string, goal: number, extra: Partial<Step> = {}): Step => ({
  topicId: "topic-" + x,
  goalIds: [goals[goal].id],
  minutes: 30,
  locked: false,
  ...extra,
});
const locked = { minutes: 20, locked: true, date: today };
// D is listed before C on purpose: priority decides, not the list.
const plan: Plan = {
  goals,
  steps: [step("a", 0, locked), step("d", 1), step("c", 0)],
  budget: [90, 30, 30, 0, 0, 0, 0],
};
const agendaOf = (minutes?: number, p = plan, history = events) =>
  buildAgenda({ plan: p, items, events: history, today, timezone, minutes });
const ids = (s: ReturnType<typeof agendaOf>) =>
  s.agenda.items.map((i) => i.id.slice(6)).join(" ");

test("TC-11 · 90 phút giữ A, B, C, D và 30 phút hoãn C, D có lý do", () => {
  assert.equal(weekday(today), 0);
  const full = agendaOf();
  assert.equal(full.agenda.budget, 90);
  assert.equal(ids(full), "a b1 b2 c d");
  assert.deepEqual(full.agenda.deferred, []);
  const short = agendaOf(30);
  assert.equal(ids(short), "a b1 b2");
  assert.deepEqual(
    short.agenda.deferred.map((d) => [d.id, d.reason, d.suggest]),
    [
      ["topic-c", "Thiếu 30 phút", "2026-12-29"],
      ["topic-d", "Thiếu 30 phút", "2026-12-30"],
    ],
  );
  assert.deepEqual(short.blockers, []);
  assert.deepEqual(agendaOf(30), short);
});
test("TC-11 · Khóa vượt quỹ chặn xác nhận, hoàn tác về 90, không đổi ngày thi", () => {
  const now = (current: Plan, minutes: number, old?: Plan) => {
    const input: PlanInput = old
      ? { op: "restore", id: randomUUID(), baseVersion: 1, version: 1 }
      : {
          op: "agenda",
          id: randomUUID(),
          baseVersion: 1,
          date: today,
          minutes,
          expected: agendaKeys(agendaOf(minutes, current).agenda),
        };
    return buildPlan(input, current, old, items, events, today);
  };
  const at90 = now(plan, 90);
  const at30 = now(at90, 30);
  assert.equal(at30.agenda?.items.length, 3);
  assert.equal(at30.exceptions?.[today], 30);
  const more = {
    ...plan,
    steps: [step("a", 0, locked), step("c", 0, { ...locked, minutes: 30 })],
  };
  assert.match(agendaOf(30, more).blockers[0], /cần 50 phút nhưng chỉ còn 30/);
  assert.throws(() => now(more, 30), /cần 50 phút/);
  const undone = now(at30, 0, at90);
  assert.equal(undone.agenda?.budget, 90);
  assert.equal(undone.agenda?.items.length, 5);
  assert.deepEqual(
    undone.goals.map((g) => g.examDate),
    plan.goals.map((g) => g.examDate),
  );
  assert.throws(
    () =>
      buildPlan(
        { op: "agenda", id: randomUUID(), baseVersion: 1, date: today, minutes: 30, expected: ["lesson:topic-c"] },
        plan, undefined, items, events, today,
      ),
    /vừa đổi/,
  );
});
test("Thử bài ngắn hơn khi bài trước không vừa, chờ tiên quyết, trừ phút đã học", () => {
  const p = {
    ...plan,
    steps: [step("c", 0, { minutes: 60 }), step("d", 1), step("e", 1), step("a", 1, { date: "2026-12-30" })],
  };
  const s = agendaOf(40, p, []);
  assert.equal(ids(s), "d");
  assert.deepEqual(
    s.agenda.deferred.map((d) => d.reason),
    ["Thiếu 20 phút", "Cần học “D” trước"],
  );
  const after = agendaOf(40, p, [
    receipt("d", { kind: "complete", at: "2026-12-28T02:00:00Z" }),
  ]);
  assert.equal(after.agenda.used, 30);
  assert.equal(ids(after), "");
  assert.equal(agendaOf(70, p, [receipt("d", { kind: "complete", at: "2026-12-28T02:00:00Z" })]).agenda.items[0].id, "topic-e");
});
test("Khóa thiếu tiên quyết giữ chỗ và cảnh báo, thiếu phút trước kỳ thi cảnh báo", () => {
  const p = { ...plan, steps: [step("e", 0, locked)] };
  const s = agendaOf(30, p, []);
  assert.equal(ids(s), "e");
  assert.match(s.warnings[0], /chưa học “D”/);
  const soon = {
    ...plan,
    goals: [{ ...goals[0], examDate: "2026-12-30" }, goals[1]],
    steps: [step("a", 0), step("c", 0), step("d", 0)],
  };
  assert.match(agendaOf(30, soon, []).warnings[0], /còn 90 phút bài nhưng tới ngày thi chỉ có 60 phút/);
});

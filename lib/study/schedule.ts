import { addDays, buildDeck, dayFormatter, type DeckItem } from "./review";
import type { Agenda, Plan, Step } from "./plan";
import {
  cardItems,
  completedTopics,
  type Dashboard,
  type Receipt,
  type Summary,
} from "./types";

// Deterministic: the same plan, history and day always give the same agenda.
export const ALGORITHM = "v1";
const CARD_MINUTES = 5;
// Each further card of the same lesson, which is already open by then.
const NEXT_CARD_MINUTES = 1;

export const weekday = (day: string) =>
  (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
export const minutesOn = (plan: Plan, day: string) =>
  plan.exceptions?.[day] ?? plan.budget[weekday(day)];

type Input = {
  plan: Plan;
  items: Summary[];
  events: Receipt[];
  today: string;
  timezone: string;
  // Overrides the day's budget for a preview.
  minutes?: number;
} & Partial<Pick<Dashboard, "words" | "rules">>;
export type Schedule = {
  agenda: Agenda;
  // Must be solved before the agenda can be saved.
  blockers: string[];
  warnings: string[];
};

// Estimated from what was finished today, not from time on screen.
export function minutesUsed(
  items: Summary[],
  events: Receipt[],
  today: string,
  timezone: string,
) {
  const dayOf = dayFormatter(timezone);
  const length = new Map(items.map((i) => [i.id, i.minutes]));
  const done = new Map<string, number>();
  // A typing session knows its own time.
  let typing = 0;
  for (const e of events) {
    if (e.replaces || dayOf(e.at) !== today) continue;
    if (e.practice) {
      typing += e.practice.ms;
      continue;
    }
    done.set(
      e.kind + ":" + e.topicId,
      e.kind === "complete" ? (length.get(e.topicId) ?? 0) : CARD_MINUTES,
    );
  }
  return [...done.values()].reduce(
    (a, b) => a + b,
    Math.round(typing / 60_000),
  );
}

export function buildAgenda({
  plan,
  items,
  events,
  today,
  timezone,
  minutes,
  words = [],
  rules,
}: Input): Schedule {
  const budget = minutes ?? minutesOn(plan, today);
  const used = minutesUsed(items, events, today, timezone);
  const completed = completedTopics(items, events);
  const known = new Map(items.map((i) => [i.id, i]));
  const goals = new Map(plan.goals.map((g) => [g.id, g]));
  const blockers: string[] = [];
  const warnings: string[] = [];
  const agenda: Agenda = {
    date: today,
    budget,
    used,
    algorithm: ALGORITHM,
    items: [],
    deferred: [],
  };
  let left = Math.max(0, budget - used);
  const missing = (s: Step) =>
    (known.get(s.topicId)?.prerequisites ?? []).filter(
      (id) => !completed.has(id),
    );
  const open = plan.steps.filter(
    (s) => known.has(s.topicId) && !completed.has(s.topicId),
  );
  const name = (id: string) => known.get(id)?.title ?? id;

  // 1. Locked commitments up to today come first and are never moved here.
  const committed = open.filter((s) => s.locked && s.date && s.date <= today);
  const lockedMinutes = committed.reduce((sum, s) => sum + s.minutes, 0);
  if (lockedMinutes > left)
    blockers.push(
      `Bài đã khóa cần ${lockedMinutes} phút nhưng chỉ còn ${left} phút. Hãy tăng số phút hoặc mở khóa trong Lộ trình.`,
    );
  for (const s of committed) {
    const need = missing(s);
    if (need.length)
      warnings.push(
        `“${name(s.topicId)}” đang khóa nhưng chưa học ${need.map((id) => `“${name(id)}”`).join(", ")}.`,
      );
    agenda.items.push({
      kind: "lesson",
      id: s.topicId,
      minutes: s.minutes,
      reason: "Bạn đã khóa bài này",
    });
  }
  left = Math.max(0, left - lockedMinutes);

  // 2. Due cards, most overdue first. 3. New lessons by priority, exam, then manual order.
  // One task per lesson, however many of its cards are due.
  const byLesson = new Map<string, DeckItem[]>();
  for (const d of buildDeck(cardItems({ items, words }), events, today, timezone, rules).due)
    byLesson.set(d.item.id, [...(byLesson.get(d.item.id) ?? []), d]);
  const due = [...byLesson].map(([id, [first, ...more]]) => ({
    kind: "review" as const,
    id,
    minutes: CARD_MINUTES + NEXT_CARD_MINUTES * more.length,
    reason:
      first.state!.dueOn === today ? "Đến hạn hôm nay" : "Quá hạn, cần ôn trước",
  }));
  const rank = new Map(
    plan.steps.map((s, order) => {
      const mine = s.goalIds.flatMap((id) => goals.get(id) ?? []);
      return [
        s.topicId,
        {
          priority: Math.max(0, ...mine.map((g) => g.priority)),
          exam: mine.map((g) => g.examDate ?? "9999").sort()[0] ?? "9999",
          order,
        },
      ];
    }),
  );
  const rest = open
    .filter((s) => !committed.includes(s) && !(s.date && s.date > today))
    .sort((a, b) => {
      const x = rank.get(a.topicId)!,
        y = rank.get(b.topicId)!;
      return (
        y.priority - x.priority ||
        x.exam.localeCompare(y.exam) ||
        x.order - y.order ||
        a.topicId.localeCompare(b.topicId)
      );
    });
  const label = { 3: "cao", 2: "vừa", 1: "thấp", 0: "chưa đặt" };
  const waiting: Agenda["deferred"] = [];
  for (const task of [
    ...due,
    ...rest.map((s) => ({
      kind: "lesson" as const,
      id: s.topicId,
      minutes: s.minutes,
      reason: `Ưu tiên ${label[rank.get(s.topicId)!.priority as 0 | 1 | 2 | 3]}`,
      need: missing(s),
    })),
  ]) {
    const need = "need" in task ? task.need : [];
    if (need.length)
      waiting.push({
        kind: task.kind,
        id: task.id,
        minutes: task.minutes,
        reason: `Cần học ${need.map((id) => `“${name(id)}”`).join(", ")} trước`,
      });
    else if (task.minutes <= left) {
      left -= task.minutes;
      agenda.items.push({
        kind: task.kind,
        id: task.id,
        minutes: task.minutes,
        reason: task.reason,
      });
    } else
      waiting.push({
        kind: task.kind,
        id: task.id,
        minutes: task.minutes,
        reason: `Thiếu ${task.minutes - left} phút`,
      });
  }

  // 4. Offer the first free day in the next week. Dates only change when the user says so.
  const free = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i + 1);
    const taken = open
      .filter((s) => s.date === day)
      .reduce((sum, s) => sum + s.minutes, 0);
    return { day, left: minutesOn(plan, day) - taken };
  });
  agenda.deferred = waiting.map((task) => {
    if (task.reason.startsWith("Cần")) return task;
    const slot = free.find((d) => d.left >= task.minutes);
    if (!slot) return task;
    slot.left -= task.minutes;
    return { ...task, suggest: slot.day };
  });

  for (const g of plan.goals) {
    if (!g.examDate || g.examDate < today) continue;
    const need = open
      .filter((s) => s.goalIds.includes(g.id))
      .reduce((sum, s) => sum + s.minutes, 0);
    let have = Math.max(0, budget - used);
    // Stops early once there is clearly enough time.
    for (let d = addDays(today, 1); d < g.examDate && have < need; d = addDays(d, 1))
      have += minutesOn(plan, d);
    if (have < need)
      warnings.push(
        `“${g.name}” còn ${need} phút bài nhưng tới ngày thi chỉ có ${have} phút.`,
      );
  }
  return { agenda, blockers, warnings };
}

export const agendaKeys = (agenda: Agenda) =>
  agenda.items.map((i) => i.kind + ":" + i.id);

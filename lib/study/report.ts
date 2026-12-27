import { labStatus, type Blueprint, type LabStatus } from "./exam";
import { addDays, buildDeck, dayFormatter, recallsByCard } from "./review";
import { isTyped, sessions, slotKey } from "./practice";
import { completedTopics, questionCountOf, type Dashboard, type Receipt, type Summary } from "./types";

// `total` 0 means there is nothing to divide by: shown as “Chưa có dữ liệu”, never as 0%.
export type Ratio = { value: number; total: number };
export const percent = ({ value, total }: Ratio) =>
  total ? `${Math.round((1000 * value) / total) / 10}%`.replace(".", ",") : null;

export type Report = {
  coverage: Ratio;
  // Studied, but on a version that has changed since.
  outdated: string[];
  missing: string[];
  recall: Ratio & { cards: number; overdue: number };
  quizFirst: Ratio;
  quizAgain: Ratio;
  typing: Ratio;
  labs: { id: string; topicId: string; title: string; status: LabStatus }[];
  lab: Ratio;
  days: number;
  waiting: number;
};

export function scopeTopics(data: Dashboard, scope: string): string[] {
  const steps = data.plan?.plan.steps ?? [];
  if (scope.startsWith("goal:")) {
    const goal = scope.slice(5);
    const mapped = data.exams
      .filter((e) => e.value.goalId === goal && !e.value.archived)
      .flatMap((e) => examTopics(e.value));
    return [
      ...new Set([
        ...steps.filter((s) => s.goalIds.includes(goal)).map((s) => s.topicId),
        ...mapped,
      ]),
    ];
  }
  if (scope.startsWith("exam:")) {
    const exam = data.exams.find((e) => e.key === scope.slice(5));
    return exam ? examTopics(exam.value) : [];
  }
  if (scope.startsWith("track:"))
    return data.items
      .filter((i) => i.track === scope.slice(6))
      .map((i) => i.id);
  // Shared topics count once.
  return [...new Set(steps.map((s) => s.topicId))];
}
export const examTopics = (b: Blueprint) => [
  ...new Set(b.parts.flatMap((p) => p.topics)),
];

export function buildReport(
  data: Dashboard,
  topics: string[],
  from: string,
  to: string,
): Report {
  const { items, events: all, timezone, today } = data;
  const dayOf = dayFormatter(timezone);
  const scope = new Set(topics);
  const byId = new Map(items.map((i) => [i.id, i]));
  const mine = all.filter((e) => scope.has(e.topicId));
  const settled = mine.filter((e) => !e.pending);
  const upTo = settled.filter((e) => dayOf(e.at) <= to);
  const inside = upTo.filter((e) => dayOf(e.at) >= from);
  const done = completedTopics(items, upTo);
  const ever = new Set(
    upTo.filter((e) => e.kind === "complete").map((e) => e.topicId),
  );
  const required = topics.filter((id) => byId.has(id));

  const recalls = [...recallsByCard(settled).values()]
    .flat()
    .filter((r) => dayOf(r.at) >= from && dayOf(r.at) <= to);
  // The first graded attempt ever, so a retry in this period stays a retry.
  const first = new Map<string, string>();
  // Each question of a lesson has its own first attempt. With one question the lesson says enough,
  // which also joins older answers that did not name it.
  const asked = (e: Receipt) => {
    const item = byId.get(e.topicId);
    const several = item && questionCountOf(item) > 1;
    return [e.topicId, several ? (e.questionId ?? "") : "", e.version].join(":");
  };
  for (const e of settled.toReversed())
    if (e.kind === "quiz") {
      if (!first.has(asked(e))) first.set(asked(e), e.id);
    }
  const quizzes = inside.filter(
    (e) => e.kind === "quiz" && e.correct !== undefined,
  );
  const ratio = (list: { correct?: boolean }[]): Ratio => ({
    value: list.filter((e) => e.correct).length,
    total: list.length,
  });
  const isFirst = (e: (typeof quizzes)[number]) =>
    first.get(asked(e)) === e.id;
  const typed = sessions(settled).flatMap((s) => {
    const seen = new Set<string>();
    return s.answered.filter((e) => {
      if (e.practice!.phase !== "test" || !isTyped(e.practice!.mode) || seen.has(slotKey(e))) return false;
      seen.add(slotKey(e));
      return dayOf(e.at) >= from && dayOf(e.at) <= to;
    });
  });
  const labs = required.flatMap((id) =>
    (byId.get(id)!.labs ?? []).map((l) => ({
      id: l.id,
      topicId: id,
      title: l.title,
      status: labStatus(upTo, l.id),
    })),
  );
  const scoped: Summary[] = required.map((id) => byId.get(id)!);
  const deck = buildDeck(scoped, settled, today, timezone, data.rules);
  return {
    coverage: {
      value: required.filter((id) => done.has(id)).length,
      total: required.length,
    },
    outdated: required.filter((id) => ever.has(id) && !done.has(id)),
    missing: required.filter((id) => !ever.has(id)),
    recall: {
      value: recalls.filter((r) => r.event.response === "remember").length,
      total: recalls.length,
      cards: new Set(recalls.map((r) => r.event.cardId)).size,
      overdue: deck.due.filter((d) => d.state!.dueOn < today).length,
    },
    quizFirst: ratio(quizzes.filter(isFirst)),
    quizAgain: ratio(quizzes.filter((e) => !isFirst(e))),
    typing: ratio(typed),
    labs,
    lab: {
      // Nothing tried yet is missing data, not a score of zero.
      value: labs.filter((l) => l.status === "passed").length,
      total: labs.some((l) => l.status !== "none") ? labs.length : 0,
    },
    days: new Set(inside.map((e) => dayOf(e.at))).size,
    waiting: mine.length - settled.length,
  };
}

// What the evidence says for this kind of exam. Never a probability of passing.
export function readiness(
  data: Dashboard,
  exam: Dashboard["exams"][number],
): { theory?: string; practical?: string } {
  const { value: b } = exam;
  const topics = examTopics(b);
  const report = buildReport(data, topics, "0000-00-00", data.today);
  const scores = data.runs.filter(
    (r) =>
      r.examKey === exam.key &&
      r.examVersion === exam.version &&
      typeof r.score === "number",
  );
  const last = scores[0]?.score;
  const theory = [
    `Đã học ${report.coverage.value}/${report.coverage.total} bài`,
    last === undefined
      ? "chưa có điểm thi thử cho bản này"
      : `thi thử gần nhất ${last}%` +
        (b.passMark
          ? last! >= b.passMark.percent
            ? `, đạt mức ${b.passMark.percent}% bạn khai báo`
            : `, dưới mức ${b.passMark.percent}% bạn khai báo`
          : ", chưa khai báo mức đạt"),
  ].join(", ");
  const passed = report.labs.filter((l) => l.status === "passed").length;
  const failed = report.labs.filter((l) => l.status === "failed").length;
  const practical = !report.labs.length
    ? "Chưa gắn bài thực hành"
    : `Đạt ${passed}/${report.labs.length} bài thực hành` +
      (failed ? `, ${failed} bài chưa đạt` : "") +
      (passed + failed < report.labs.length
        ? `, ${report.labs.length - passed - failed} bài chưa thử`
        : "");
  return {
    ...(b.type !== "practical" && { theory }),
    ...(b.type !== "theory" && { practical }),
  };
}

export const periodStart = (today: string, days: number) =>
  days ? addDays(today, 1 - days) : "0000-00-00";

import { nextStep } from "./plan";
import { buildDeck, flips } from "./review";
import { minutesOn } from "./schedule";
import { missingBefore } from "./search";
import { mistakes } from "./skills";
import { cardItems, completedTopics, langOf, type Dashboard, type Lang, type QuestionKind, type Summary } from "./types";

// One sitting for today, put together from what is already known. The same data always gives the same steps.
export type FlowStep =
  | { kind: "review"; title: string; minutes: number; cardIds: string[]; totalDue: number }
  | {
      kind: "mistakes";
      title: string;
      minutes: number;
      lang: Lang;
      cardIds: string[];
      questions: { topicId: string; id: string; kind: QuestionKind }[];
    }
  | { kind: "lesson"; title: string; minutes: number; item: Summary; fromPlan: boolean };
export type SmartFlow = {
  steps: FlowStep[];
  totalMinutes: number;
  budgetMinutes: number;
  summary: string;
};

const DEFAULT_MINUTES = 20, SHORTEST = 5, MISTAKES = 5;

/** The lesson to go on with: the plan first, then the programme of the last lesson, then any. */
export function nextLesson(data: Dashboard, except?: string): { item: Summary; fromPlan: boolean } | undefined {
  const { items, events, plan } = data;
  const planned = plan && nextStep(plan.plan, items, events);
  if (planned && planned.id !== except) return { item: planned, fromPlan: true };
  const done = completedTopics(items, events);
  // Without the lessons it builds on, a lesson can be read but not confirmed.
  const open = items.filter((i) => i.id !== except && !done.has(i.id) && !missingBefore(i, items, done).length);
  const recent = items.find((i) => i.id === events[0]?.topicId);
  const item = open.find((i) => i.track === recent?.track) ?? open[0];
  return item && { item, fromPlan: false };
}

/** What comes after this one lesson, along the plan or along its programme. */
export function lessonAfter(data: Dashboard, item: Summary, inPlan: boolean): Summary | undefined {
  const { items, events, plan } = data;
  const done = completedTopics(items, events);
  const after = (list: Summary[]) => {
    const at = list.findIndex((i) => i.id === item.id);
    // Around the end too: what was skipped earlier is still waiting.
    return [...list.slice(at + 1), ...list.slice(0, Math.max(0, at))].find((i) => i.id !== item.id && !done.has(i.id));
  };
  const known = new Map(items.map((i) => [i.id, i]));
  const steps = plan?.plan.steps.flatMap((s) => known.get(s.topicId) ?? []) ?? [];
  const planned = inPlan && steps.some((i) => i.id === item.id) ? after(steps) : undefined;
  return planned ?? after(items.filter((i) => i.track === item.track)) ?? nextLesson(data, item.id)?.item;
}

export function buildSmartFlow(data: Dashboard, budgetOverride?: number): SmartFlow {
  const asked = budgetOverride ?? (data.plan ? minutesOn(data.plan.plan, data.today) : DEFAULT_MINUTES);
  // Nothing at all is a choice for this day. Anything else is at least worth sitting down for.
  if (asked <= 0)
    return { steps: [], totalMinutes: 0, budgetMinutes: 0, summary: "Bạn đặt 0 phút cho hôm nay nên không có phiên nào được xếp." };
  const budgetMinutes = Math.max(SHORTEST, asked);
  const steps: FlowStep[] = [];

  const due = buildDeck(cardItems(data), data.events, data.today, data.timezone, data.rules)
    .due.filter((d) => flips(d, data.rules));
  const cardIds = due
    .slice(0, Math.max(5, Math.min(15, Math.floor(budgetMinutes * 0.8))))
    .map((d) => d.cardId);
  if (cardIds.length)
    steps.push({ kind: "review", title: "Ôn thẻ đến hạn", minutes: Math.max(1, Math.ceil(cardIds.length * 0.5)), cardIds, totalDue: due.length });

  const recent = cardItems(data).find((i) => i.id === data.events[0]?.topicId);
  const langs = new Set<Lang>([...(recent ? [langOf(recent.track)] : []), "en", "zh", "vi"]);
  for (const lang of langs) {
    const wrong = mistakes(data, lang);
    const questions = wrong.questions.slice(0, MISTAKES);
    const again = wrong.cards.filter((id) => !cardIds.includes(id)).slice(0, MISTAKES - questions.length);
    const count = questions.length + again.length;
    if (!count) continue;
    steps.push({ kind: "mistakes", title: "Sửa lỗi gần đây", minutes: Math.max(2, Math.ceil(count * 0.7)), lang, cardIds: again, questions });
    break;
  }

  const next = nextLesson(data);
  if (next) steps.push({ kind: "lesson", title: next.item.title, minutes: next.item.minutes, ...next });

  const parts = steps.map((s) =>
    s.kind === "review" ? `${s.cardIds.length} thẻ ôn`
      : s.kind === "mistakes" ? `${s.questions.length + s.cardIds.length} lỗi cần sửa`
        : "1 bài mới",
  );
  return {
    steps,
    totalMinutes: steps.reduce((sum, s) => sum + s.minutes, 0),
    budgetMinutes,
    summary: parts.join(" · ") || "Hôm nay bạn đã hoàn thành tất cả mục tiêu.",
  };
}

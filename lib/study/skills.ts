import { recentActivity } from "./activity";
import { weakCards } from "./practice";
import { addDays, dayFormatter, reviewAccess } from "./review";
import {
  cardIdsOf,
  cardItems,
  completedTopics,
  langOf,
  type Dashboard,
  type Lang,
  type QuestionKind,
  type Receipt,
  type Summary,
} from "./types";

// Everything here is read from the answers that are already kept. Nothing is stored apart,
// so the same answer sent twice can never count twice.

export type Mistakes = {
  cards: string[];
  questions: { topicId: string; id: string; kind: QuestionKind }[];
  // Lessons with a sentence whose latest try was not right.
  lines: string[];
};
/** What was wrong the last time, by kind. Done right once, it leaves the list. */
export function mistakes(data: Pick<Dashboard, "items" | "events" | "words">, lang: Lang): Mistakes {
  const { items, events } = data;
  const done = completedTopics(items, events);
  const lessons = new Map(items.filter((i) => done.has(i.id) && langOf(i.track) === lang).map((i) => [i.id, i]));
  const canReview = reviewAccess(events);
  const cards = new Set(items
    .filter((item) => langOf(item.track) === lang)
    .flatMap((item) => cardIdsOf(item).filter((id) => canReview(item.id, id))));
  for (const { item, card } of data.words)
    if (langOf(item.track) === lang) cards.add(card.id);
  const seen = new Set<string>();
  const questions: Mistakes["questions"] = [];
  const lines = new Set<string>();
  for (const e of events) {
    if (e.pending || e.correct === undefined || !lessons.has(e.topicId)) continue;
    const key = e.kind === "quiz" ? e.questionId : e.passage && [e.topicId, e.passage.task, e.passage.branch, e.passage.index].join(":");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (e.correct) continue;
    if (e.kind === "quiz") questions.push({ topicId: e.topicId, id: key, kind: e.skill ?? "reading" });
    else lines.add(e.topicId);
  }
  return { cards: [...weakCards(events)].filter((id) => cards.has(id)), questions, lines: [...lines] };
}

/** The language most of these cards are in. A run is typed in one language, so the others are left for another run. */
export function langOfCards(data: Pick<Dashboard, "items" | "words">, ids: string[]) {
  const langs = new Map(cardItems(data).flatMap((i) => cardIdsOf(i).map((id) => [id, langOf(i.track)] as const)));
  const groups = new Map<Lang, string[]>();
  for (const id of new Set(ids)) {
    const lang = langs.get(id);
    if (lang) groups.set(lang, [...(groups.get(lang) ?? []), id]);
  }
  const [most, ...others] = [...groups].sort(([, a], [, b]) => b.length - a.length);
  return most && { lang: most[0], ids: most[1], left: others.reduce((n, [, list]) => n + list.length, 0) };
}

/** Lessons where most answers of the last month were wrong. */
export function weakLessons(data: Pick<Dashboard, "items" | "events" | "today" | "timezone">, lang: Lang) {
  const dayOf = dayFormatter(data.timezone);
  const from = addDays(data.today, -29);
  const count = new Map<string, { wrong: number; total: number }>();
  for (const e of data.events) {
    if (e.correct === undefined || e.kind === "lab" || (e.practice && e.practice.phase !== "test") || dayOf(e.at) < from) continue;
    const n = count.get(e.topicId) ?? { wrong: 0, total: 0 };
    count.set(e.topicId, { wrong: n.wrong + (e.correct ? 0 : 1), total: n.total + 1 });
  }
  return data.items
    .flatMap((item) => {
      const n = count.get(item.id);
      return n && n.wrong && langOf(item.track) === lang ? [{ item, ...n }] : [];
    })
    .sort((a, b) => b.wrong / b.total - a.wrong / a.total || b.wrong - a.wrong || (a.item.id < b.item.id ? -1 : 1))
    .slice(0, 5);
}

// One thing counts once a day, however often it is done again.
const thing = (e: Receipt) => {
  if (e.kind === "complete") return e.topicId;
  if (e.kind === "quiz") return e.questionId ?? e.topicId;
  if (e.passage) return [e.topicId, e.passage.task, e.passage.branch, e.passage.index].join(":");
  if (e.lab) return e.lab.id;
  return e.cardId ?? e.topicId;
};
export function motivation(data: Pick<Dashboard, "today" | "timezone" | "events" | "settings">) {
  const dayOf = dayFormatter(data.timezone);
  const { today } = data;
  const days = new Map<string, Set<string>>();
  for (const e of data.events) {
    if (e.replaces) continue;
    const day = dayOf(e.at);
    if (!days.has(day)) days.set(day, new Set());
    if (!e.practice || e.practice.phase === "test") days.get(day)!.add(e.kind + ":" + thing(e));
  }
  // A day that is not over yet does not break the row.
  let streak = 0;
  for (let day = days.has(today) ? today : addDays(today, -1); days.has(day); day = addDays(day, -1)) ++streak;
  let best = 0;
  for (const day of days.keys()) {
    if (days.has(addDays(day, -1))) continue;
    let n = 1;
    while (days.has(addDays(day, n))) ++n;
    best = Math.max(best, n);
  }
  const goal = data.settings.dailyGoal;
  return {
    streak,
    best,
    done: days.get(today)?.size ?? 0,
    goal,
    // The challenge of the week: five days of seven at the chosen goal.
    week: goal ? recentActivity(data).calendar.filter(({ date }) => (days.get(date)?.size ?? 0) >= goal).length : 0,
  };
}

/** A lesson that has this kind of data and is not finished yet, in the order of the programme. */
export const nextFor = (items: Summary[], done: Set<string>, has: (i: Summary) => number) =>
  items.find((i) => !done.has(i.id) && has(i) > 0);

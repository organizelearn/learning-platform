import { completedTopics, type Dashboard } from "./types";

export type FirstStep = { id: "path" | "lesson" | "word" | "goal"; done: boolean };
const NEW_DAYS = 14;

/** The four things that make the rest of the app useful, ticked off by what is already there. Nothing once they are done or the owner is no longer new. */
export function firstSteps(data: Pick<Dashboard, "items" | "events" | "words" | "plan" | "settings" | "today">): FirstStep[] {
  const { items, events, words, plan, settings, today } = data;
  const known = new Date(Date.parse(today) - NEW_DAYS * 86400_000).toISOString();
  if (events.some((e) => e.at < known)) return [];
  const steps: FirstStep[] = [
    { id: "path", done: !!plan?.plan.steps.length || !!settings.enabledPacks?.length },
    { id: "lesson", done: completedTopics(items, events).size > 0 },
    { id: "word", done: words.length > 0 },
    { id: "goal", done: !!settings.dailyGoal },
  ];
  return steps.every((s) => s.done) ? [] : steps;
}

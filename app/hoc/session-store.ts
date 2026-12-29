import { completedTopics, type Dashboard, type Lang, type QuestionKind, type Receipt } from "@/lib/study/types";
import type { FlowStep, SmartFlow } from "@/lib/study/session-flow";

// Today's sitting while it is open. It outlives F5 and a look at another screen, for as long as this tab
// lives. Only ids are written down: titles and words stay in the answers of the server or the locked pack.
type Kept =
  | { kind: "review"; minutes: number; cardIds: string[]; totalDue: number }
  | { kind: "mistakes"; minutes: number; lang: Lang; cardIds: string[]; questions: { topicId: string; id: string; kind: QuestionKind }[] }
  | { kind: "lesson"; minutes: number; topicId: string; fromPlan: boolean };
export type Sitting = {
  id: string;
  owner: string;
  day: string;
  steps: Kept[];
  budgetMinutes: number;
  at: number;
  skipped: number[];
  // The newest answer when it began. Everything newer belongs to this sitting.
  since?: string;
};

const KEY = "studyhub:sitting";

export function readSitting(): Sitting | undefined {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Sitting | null;
    return kept && Array.isArray(kept.steps) && Array.isArray(kept.skipped) && Number.isInteger(kept.at) ? kept : undefined;
  } catch {
    // No window on the server, storage is not allowed, or the text is damaged.
    return undefined;
  }
}

export function writeSitting(sitting?: Sitting) {
  try {
    if (sitting) window.sessionStorage.setItem(KEY, JSON.stringify(sitting));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Without storage the sitting still runs, it only does not survive F5.
  }
}

export const startSitting = (flow: SmartFlow, data: Pick<Dashboard, "owner" | "today" | "events">): Sitting => ({
  id: crypto.randomUUID(),
  owner: data.owner,
  day: data.today,
  budgetMinutes: flow.budgetMinutes,
  at: 0,
  skipped: [],
  since: data.events[0]?.id,
  steps: flow.steps.map((step): Kept => {
    if (step.kind === "lesson") return { kind: step.kind, minutes: step.minutes, topicId: step.item.id, fromPlan: step.fromPlan };
    const { kind, minutes, cardIds } = step;
    return kind === "review" ? { kind, minutes, cardIds, totalDue: step.totalDue } : { kind, minutes, cardIds, lang: step.lang, questions: step.questions };
  }),
});

/** The steps again, with the lesson as it is now. One that has left the store is left out. */
export function flowOf({ steps, budgetMinutes }: Sitting, data: Pick<Dashboard, "items">): SmartFlow {
  const known = steps.flatMap((step): FlowStep[] => {
    if (step.kind === "review") return [{ ...step, title: "Ôn thẻ đến hạn" }];
    if (step.kind === "mistakes") return [{ ...step, title: "Sửa lỗi gần đây" }];
    const item = data.items.find((i) => i.id === step.topicId);
    return item ? [{ kind: "lesson", title: item.title, minutes: step.minutes, item, fromPlan: step.fromPlan }] : [];
  });
  return { steps: known, budgetMinutes, totalMinutes: known.reduce((sum, s) => sum + s.minutes, 0), summary: "" };
}

/** What was answered since the sitting began. The list has the newest first. */
export function answeredIn({ since }: Pick<Sitting, "since">, events: Receipt[]): Receipt[] {
  const at = since ? events.findIndex((e) => e.id === since) : events.length;
  return events.slice(0, Math.max(0, at));
}

/** Worth going on with: from today, of this owner, begun and not finished. */
export function canResume(sitting: Sitting | undefined, data: Pick<Dashboard, "owner" | "today" | "events" | "items">): sitting is Sitting {
  if (!sitting || sitting.owner !== data.owner || sitting.day !== data.today) return false;
  const { steps } = flowOf(sitting, data);
  const now = steps[sitting.at];
  if (!now) return false;
  // The last step is done but the summary was never opened: nothing is left to do.
  if (sitting.at === steps.length - 1 && now.kind === "lesson" && completedTopics(data.items, data.events).has(now.item.id)) return false;
  return sitting.at > 0 || answeredIn(sitting, data.events).length > 0;
}

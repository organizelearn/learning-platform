import { describeChanges, type Plan } from "./plan";
import { sameJson } from "./types";

// One difference between the saved plan and a draft made from an older version.
export type Choice = {
  key: string;
  // What taking the draft would do to the saved plan.
  text: string;
  // Only this side changed it since the common version. "both" needs a decision.
  side: "cloud" | "draft" | "both";
};
const order = (plan: Plan, among: Set<string>) =>
  plan.steps.map((s) => s.topicId).filter((id) => among.has(id));

function parts(plan: Plan) {
  return new Map<string, unknown>([
    // The exam date has its own operation and always follows the saved plan.
    ...plan.goals.map(
      (g) => ["goal:" + g.id, { ...g, examDate: undefined }] as const,
    ),
    ...plan.steps.map((s) => ["step:" + s.topicId, s] as const),
    ...plan.budget.map((m, i) => ["budget:" + i, m] as const),
  ]);
}

export function comparePlans(
  base: Plan,
  cloud: Plan,
  draft: Plan,
  title: (id: string) => string,
): Choice[] {
  const [b, c, d] = [base, cloud, draft].map(parts);
  const out: Choice[] = [];
  for (const key of new Set([...c.keys(), ...d.keys()])) {
    if (sameJson(c.get(key), d.get(key))) continue;
    const mine = !sameJson(b.get(key), d.get(key)),
      theirs = !sameJson(b.get(key), c.get(key));
    const text = describeChanges(
      cloud,
      mergePlans(cloud, draft, new Set([key])),
      title,
    ).join("; ");
    out.push({
      key,
      text: text || "Giữ như bản nháp",
      side: mine && theirs ? "both" : mine ? "draft" : "cloud",
    });
  }
  const shared = new Set(
    cloud.steps
      .map((s) => s.topicId)
      .filter((id) => draft.steps.some((s) => s.topicId === id)),
  );
  if (!sameJson(order(cloud, shared), order(draft, shared))) {
    const old = order(base, shared);
    const mine = !sameJson(old, order(draft, shared)),
      theirs = !sameJson(old, order(cloud, shared));
    out.push({
      key: "order",
      text: "Dùng thứ tự bài của bản nháp",
      side: mine && theirs ? "both" : mine ? "draft" : "cloud",
    });
  }
  return out;
}

// The saved plan with the chosen parts of the draft put in.
export function mergePlans(cloud: Plan, draft: Plan, take: Set<string>): Plan {
  const pick = <T>(
    kind: string,
    mine: T[],
    theirs: T[],
    id: (x: T) => string,
  ) => {
    const drafts = new Map(theirs.map((x) => [id(x), x]));
    const have = new Set(mine.map(id));
    return [
      ...mine.flatMap((x) =>
        take.has(kind + id(x)) ? (drafts.get(id(x)) ?? []) : [x],
      ),
      ...theirs.filter((x) => !have.has(id(x)) && take.has(kind + id(x))),
    ] as T[];
  };
  const exams = new Map(cloud.goals.map((g) => [g.id, g.examDate]));
  const goals = pick("goal:", cloud.goals, draft.goals, (g) => g.id).map((g) =>
    exams.has(g.id) ? { ...g, examDate: exams.get(g.id) } : g,
  );
  let steps = pick("step:", cloud.steps, draft.steps, (s) => s.topicId);
  if (take.has("order")) {
    const at = new Map(draft.steps.map((s, i) => [s.topicId, i]));
    const slots = steps.flatMap((s, i) => (at.has(s.topicId) ? [i] : []));
    const moved = slots
      .map((i) => steps[i])
      .sort((a, b) => at.get(a.topicId)! - at.get(b.topicId)!);
    steps = [...steps];
    slots.forEach((slot, i) => (steps[slot] = moved[i]));
  }
  // Never leaves a step on a goal that the merge removed.
  const alive = new Set(goals.map((g) => g.id));
  return {
    ...cloud,
    goals,
    steps: steps.map((s) => ({
      ...s,
      goalIds: s.goalIds.filter((id) => alive.has(id)),
    })),
    budget: cloud.budget.map((m, i) =>
      take.has("budget:" + i) ? draft.budget[i] : m,
    ),
  };
}

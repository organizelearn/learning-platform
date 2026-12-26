import { completedTopics, type Receipt, type Summary, type Track } from "./types";

export const goalTypes = {
  language: "Ngoại ngữ",
  skill: "Kỹ năng",
  theory: "Lý thuyết",
  practical: "Thực hành",
  mixed: "Hỗn hợp",
};
export const priorities = { 3: "Cao", 2: "Vừa", 1: "Thấp" };

// A template from the content repository. Copying it never links back for writing.
export type Path = {
  id: string;
  version: number;
  title: string;
  track: Track;
  level: string;
  topics: string[];
  // Labs in the sequence. They wait for M3 and are named, not dropped silently.
  skipped: string[];
};
export type Goal = {
  id: string;
  name: string;
  type: keyof typeof goalTypes;
  priority: 1 | 2 | 3;
  examDate?: string;
  source?: { pathId: string; version: number; topics: string[] };
};
export type Step = {
  topicId: string;
  goalIds: string[];
  minutes: number;
  locked: boolean;
  date?: string;
};
// Budget is minutes per weekday, Monday first.
export type Task = {
  kind: "lesson" | "review";
  // The topic. A review is the card that belongs to it.
  id: string;
  minutes: number;
  reason: string;
};
// A confirmed day: what was kept, what was put off and why.
export type Agenda = {
  date: string;
  budget: number;
  used: number;
  algorithm: string;
  items: Task[];
  deferred: (Task & { suggest?: string })[];
};
export type Plan = {
  goals: Goal[];
  steps: Step[];
  budget: number[];
  // Minutes for single days that differ from the weekly budget.
  exceptions?: Record<string, number>;
  agenda?: Agenda;
};
export type PlanInput =
  | {
      op: "save";
      id: string;
      baseVersion: number;
      plan: Plan;
      // Locked topics the user explicitly unlocked while editing.
      unlocked: string[];
    }
  | {
      op: "exam";
      id: string;
      baseVersion: number;
      goalId: string;
      examDate: string | null;
    }
  | { op: "restore"; id: string; baseVersion: number; version: number }
  | {
      op: "agenda";
      id: string;
      baseVersion: number;
      date: string;
      minutes: number;
      // What the preview showed. The server refuses if its own result differs.
      expected: string[];
    };
export type Revision = {
  id: string;
  version: number;
  op: PlanInput["op"];
  at: string;
  restored?: number;
  plan: Plan;
};
export type RevisionInfo = Omit<Revision, "plan">;
export type Issue = { message: string; topicId?: string };

export const emptyPlan: Plan = {
  goals: [],
  steps: [],
  budget: [30, 30, 30, 30, 30, 30, 30],
};

export const shortDay = (day: string) => day.split("-").reverse().join("/");
type Title = (topicId: string) => string;
export const titles = (items: Summary[]): Title => {
  const map = new Map(items.map((i) => [i.id, i.title]));
  return (id) => map.get(id) ?? id;
};

// Rules every saved plan must satisfy, whatever the previous version was.
export function checkPlan(
  plan: Plan,
  items: Summary[],
  events: Receipt[],
  previous?: Plan,
): Issue[] {
  const issues: Issue[] = [];
  const title = titles(items);
  const known = new Map(items.map((i) => [i.id, i]));
  const kept = new Set(previous?.steps.map((s) => s.topicId));
  const completed = completedTopics(items, events);
  const goals = new Set(plan.goals.map((g) => g.id));
  const names = plan.goals.map((g) => g.name.trim().toLowerCase());
  if (goals.size !== plan.goals.length)
    issues.push({ message: "Mục tiêu bị lặp." });
  if (new Set(names).size !== names.length)
    issues.push({ message: "Hai mục tiêu trùng tên. Hãy đổi tên một mục." });
  const position = new Map<string, number>();
  plan.steps.forEach((s, i) => {
    if (position.has(s.topicId))
      issues.push({
        topicId: s.topicId,
        message: `“${title(s.topicId)}” đã có trong lộ trình.`,
      });
    else position.set(s.topicId, i);
  });
  for (const [i, step] of plan.steps.entries()) {
    const { topicId } = step;
    const add = (message: string) => issues.push({ topicId, message });
    if (
      !step.goalIds.length ||
      new Set(step.goalIds).size !== step.goalIds.length ||
      step.goalIds.some((id) => !goals.has(id))
    )
      add(`“${title(topicId)}” cần gắn với ít nhất một mục tiêu.`);
    const item = known.get(topicId);
    if (!item) {
      // A topic retired after it was planned may stay until the user removes it.
      if (!kept.has(topicId)) add(`Không tìm thấy bài ${topicId}.`);
      continue;
    }
    for (const need of item.prerequisites ?? []) {
      if (completed.has(need)) continue;
      const at = position.get(need);
      if (at === undefined)
        add(
          `“${item.title}” cần học “${title(need)}” trước. Hãy thêm bài đó vào lộ trình.`,
        );
      else if (at > i)
        add(`“${title(need)}” phải đứng trước “${item.title}”.`);
      else {
        const before = plan.steps[at].date;
        if (before && step.date && before > step.date)
          add(
            `Ngày học “${item.title}” không được trước ngày học “${title(need)}”.`,
          );
      }
    }
  }
  return issues;
}

// Rules about what an ordinary save may change from the version it was based on.
export function checkChange(
  previous: Plan,
  next: Plan,
  unlocked: string[],
  today: string,
  title: Title,
): Issue[] {
  const issues: Issue[] = [];
  const goals = new Map(previous.goals.map((g) => [g.id, g]));
  for (const goal of next.goals) {
    const old = goals.get(goal.id);
    if (old && old.examDate !== goal.examDate)
      issues.push({
        message: `Đổi ngày thi của “${goal.name}” bằng nút Đổi ngày thi.`,
      });
    if (!old && goal.examDate && goal.examDate < today)
      issues.push({ message: `Ngày thi của “${goal.name}” đã qua.` });
  }
  const was = new Map(previous.steps.map((s, i) => [s.topicId, { ...s, i }]));
  const now = new Map(next.steps.map((s, i) => [s.topicId, { ...s, i }]));
  for (const { topicId, date } of next.steps)
    if (date && date < today && was.get(topicId)?.date !== date)
      issues.push({ topicId, message: `Ngày học “${title(topicId)}” đã qua.` });
  const free = new Set(unlocked);
  for (const [topicId, old] of was) {
    if (!old.locked || free.has(topicId)) continue;
    const step = now.get(topicId);
    // Others may be added or removed, but none may cross a locked step.
    const crossed =
      step &&
      previous.steps.some((other, i) => {
        const at = now.get(other.topicId)?.i;
        return at !== undefined && i < old.i !== at < step.i;
      });
    if (
      !step?.locked ||
      step.date !== old.date ||
      step.minutes !== old.minutes ||
      crossed
    )
      issues.push({
        topicId,
        message: `“${title(topicId)}” đang khóa. Hãy mở khóa trước khi đổi.`,
      });
  }
  return issues;
}

// Topics outside the longest run that kept its order are the ones that moved.
function moved(before: string[], after: string[]) {
  const index = new Map(before.map((id, i) => [id, i]));
  const common = after.filter((id) => index.has(id));
  const best: string[][] = [];
  common.forEach((id, i) => {
    let run: string[] = [];
    for (let j = 0; j < i; j++)
      if (index.get(common[j])! < index.get(id)! && best[j].length > run.length)
        run = best[j];
    best.push([...run, id]);
  });
  const stay = new Set(
    best.reduce((a, b) => (b.length > a.length ? b : a), [] as string[]),
  );
  return new Set(common.filter((id) => !stay.has(id)));
}

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const day = (value?: string) => (value ? shortDay(value) : "chưa đặt");

// Every difference in words. An empty list means the two plans are the same.
export function describeChanges(
  before: Plan,
  after: Plan,
  title: Title,
): string[] {
  const out: string[] = [];
  const oldGoals = new Map(before.goals.map((g) => [g.id, g]));
  const newGoals = new Map(after.goals.map((g) => [g.id, g]));
  for (const g of before.goals)
    if (!newGoals.has(g.id)) out.push(`Bỏ mục tiêu “${g.name}”`);
  for (const g of after.goals) {
    const old = oldGoals.get(g.id);
    if (!old) {
      out.push(
        `Thêm mục tiêu “${g.name}”` +
          (g.examDate ? `, thi ${shortDay(g.examDate)}` : ""),
      );
      continue;
    }
    if (old.name !== g.name) out.push(`Đổi tên “${old.name}” thành “${g.name}”`);
    if (old.type !== g.type)
      out.push(`“${g.name}”: loại ${goalTypes[old.type]} → ${goalTypes[g.type]}`);
    if (old.priority !== g.priority)
      out.push(
        `“${g.name}”: ưu tiên ${priorities[old.priority]} → ${priorities[g.priority]}`,
      );
    if (old.examDate !== g.examDate)
      out.push(`“${g.name}”: ngày thi ${day(old.examDate)} → ${day(g.examDate)}`);
    if (old.source?.version !== g.source?.version)
      out.push(`“${g.name}”: đối chiếu mẫu phiên bản ${g.source?.version}`);
  }
  const oldSteps = new Map(before.steps.map((s) => [s.topicId, s]));
  const newSteps = new Set(after.steps.map((s) => s.topicId));
  for (const s of before.steps)
    if (!newSteps.has(s.topicId))
      out.push(`Bỏ bài “${title(s.topicId)}”` + (s.locked ? " (đang khóa)" : ""));
  const moves = moved(
    before.steps.map((s) => s.topicId),
    after.steps.map((s) => s.topicId),
  );
  after.steps.forEach((s, i) => {
    const old = oldSteps.get(s.topicId);
    const name = `“${title(s.topicId)}”`;
    if (!old) {
      out.push(`Thêm bài ${name}`);
      return;
    }
    if (moves.has(s.topicId)) out.push(`Chuyển ${name} tới vị trí ${i + 1}`);
    if (old.date !== s.date)
      out.push(`${name}: ngày học ${day(old.date)} → ${day(s.date)}`);
    if (old.minutes !== s.minutes)
      out.push(`${name}: ${old.minutes} → ${s.minutes} phút`);
    if (old.locked !== s.locked) out.push((s.locked ? "Khóa " : "Mở khóa ") + name);
    if ([...old.goalIds].sort().join() !== [...s.goalIds].sort().join())
      out.push(
        `${name}: mục tiêu ` +
          (s.goalIds.map((id) => newGoals.get(id)?.name ?? id).join(", ") ||
            "chưa gắn"),
      );
  });
  const dates = new Set([
    ...Object.keys(before.exceptions ?? {}),
    ...Object.keys(after.exceptions ?? {}),
  ]);
  for (const date of [...dates].sort()) {
    const [a, b] = [before.exceptions?.[date], after.exceptions?.[date]];
    if (a !== b)
      out.push(
        `Ngày ${shortDay(date)}: ${a ?? "theo tuần"} → ${b ?? "theo tuần"} phút`,
      );
  }
  const tasks = (p: Plan) =>
    p.agenda &&
    `${p.agenda.date} ${p.agenda.items.map((i) => i.kind + i.id).join()}`;
  if (tasks(before) !== tasks(after))
    out.push(
      after.agenda
        ? `Lịch ${shortDay(after.agenda.date)}: ${after.agenda.items.map((i) => (i.kind === "review" ? "ôn " : "") + `“${title(i.id)}”`).join(", ") || "không có việc"}`
        : "Bỏ lịch ngày đã xác nhận",
    );
  before.budget.forEach((minutes, i) => {
    if (minutes !== after.budget[i])
      out.push(`${weekdays[i]}: ${minutes} → ${after.budget[i]} phút`);
  });
  return out;
}

function link(plan: Plan, goalId: string, topics: string[], items: Summary[]) {
  const minutes = new Map(items.map((i) => [i.id, i.minutes]));
  const wanted = new Set(topics);
  const have = new Set(plan.steps.map((s) => s.topicId));
  return [
    ...plan.steps.map((s) =>
      wanted.has(s.topicId) && !s.goalIds.includes(goalId)
        ? { ...s, goalIds: [...s.goalIds, goalId] }
        : s,
    ),
    ...[...wanted]
      .filter((id) => !have.has(id))
      .map((topicId) => ({
        topicId,
        goalIds: [goalId],
        minutes: minutes.get(topicId) ?? 30,
        locked: false,
      })),
  ];
}

export const addTopics = (
  plan: Plan,
  goalId: string,
  topics: string[],
  items: Summary[],
): Plan => ({ ...plan, steps: link(plan, goalId, topics, items) });

// Copies a template. A topic another goal already uses stays one step with two goals.
export function addGoal(
  plan: Plan,
  goal: Goal,
  path: Path | undefined,
  items: Summary[],
): Plan {
  if (!path) return { ...plan, goals: [...plan.goals, goal] };
  const { id: pathId, version, topics } = path;
  const source = { pathId, version, topics: [...topics] };
  return addTopics(
    { ...plan, goals: [...plan.goals, { ...goal, source }] },
    goal.id,
    topics,
    items,
  );
}

function unlink(plan: Plan, goalId: string, match: (s: Step) => boolean) {
  return plan.steps.flatMap((s) => {
    if (!s.goalIds.includes(goalId) || !match(s)) return [s];
    const goalIds = s.goalIds.filter((id) => id !== goalId);
    return goalIds.length ? [{ ...s, goalIds }] : [];
  });
}

export const removeGoal = (plan: Plan, goalId: string): Plan => ({
  ...plan,
  goals: plan.goals.filter((g) => g.id !== goalId),
  steps: unlink(plan, goalId, () => true),
});

export function pathUpdate(goal: Goal, paths: Path[]) {
  const { source } = goal;
  const path = source && paths.find((p) => p.id === source.pathId);
  if (!path || path.version === source.version) return undefined;
  return {
    path,
    added: path.topics.filter((id) => !source.topics.includes(id)),
    removed: source.topics.filter((id) => !path.topics.includes(id)),
  };
}

// Brings a changed template into the draft only when asked. Locked steps are left alone.
export function applyPath(
  plan: Plan,
  goalId: string,
  update: NonNullable<ReturnType<typeof pathUpdate>>,
  accept: boolean,
  items: Summary[],
): Plan {
  const { id: pathId, version, topics } = update.path;
  const next = {
    ...plan,
    goals: plan.goals.map((g) =>
      g.id === goalId
        ? { ...g, source: { pathId, version, topics: [...topics] } }
        : g,
    ),
  };
  if (!accept) return next;
  const removed = new Set(update.removed);
  next.steps = unlink(next, goalId, (s) => removed.has(s.topicId) && !s.locked);
  return addTopics(next, goalId, update.added, items);
}

export function nextStep(plan: Plan, items: Summary[], events: Receipt[]) {
  const completed = completedTopics(items, events);
  const known = new Map(items.map((i) => [i.id, i]));
  return plan.steps
    .filter((s) => !completed.has(s.topicId))
    .map((s) => known.get(s.topicId))
    .find((i) => i && (i.prerequisites ?? []).every((id) => completed.has(id)));
}

import { z } from "zod";
import { docVersions, latestDoc, saveDoc, type Doc } from "./docs";
import { StudyError } from "./logic";
import {
  checkChange,
  checkPlan,
  describeChanges,
  emptyPlan,
  goalTypes,
  titles,
  type Plan,
  type PlanInput,
  type Revision,
} from "./plan";
import {
  activeWords,
  rulesFor,
  settingsFor,
  todayIn,
} from "./personal-store";
import { agendaKeys, buildAgenda } from "./schedule";
import { studyCatalog } from "./deck-store";
import { historyFor, type Actor } from "./store";
import type { Dashboard, Receipt, Summary } from "./types";
import { wordCardOf } from "./words";


const topicId = z
  .string()
  .regex(/^topic-[a-z0-9-]+$/)
  .max(80);
const plan = z
  .object({
    goals: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            name: z.string().trim().min(1).max(80),
            type: z.enum(
              Object.keys(goalTypes) as [keyof typeof goalTypes],
            ),
            priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
            examDate: z.iso.date().optional(),
            source: z
              .object({
                pathId: z.string().max(80),
                version: z.number().int().positive(),
                topics: z.array(topicId).max(400),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .max(20),
    steps: z
      .array(
        z
          .object({
            topicId,
            goalIds: z.array(z.string().uuid()).max(20),
            minutes: z.number().int().min(1).max(240),
            locked: z.boolean(),
            date: z.iso.date().optional(),
          })
          .strict(),
      )
      .max(400),
    budget: z.array(z.number().int().min(0).max(1440)).length(7),
  })
  .strict();
const base = {
  id: z.string().uuid(),
  baseVersion: z.number().int().min(0),
};
export const planInput = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("save"),
      ...base,
      plan,
      unlocked: z.array(topicId).max(400),
    })
    .strict(),
  z
    .object({
      op: z.literal("exam"),
      ...base,
      goalId: z.string().uuid(),
      examDate: z.iso.date().nullable(),
    })
    .strict(),
  z
    .object({
      op: z.literal("agenda"),
      ...base,
      date: z.iso.date(),
      minutes: z.number().int().min(0).max(1440),
      expected: z.array(z.string().max(100)).max(700),
    })
    .strict(),
  z
    .object({
      op: z.literal("restore"),
      ...base,
      version: z.number().int().positive(),
    })
    .strict(),
]);

// The plan that a request asks for, or an error that names what to fix.
export function buildPlan(
  input: PlanInput,
  current: Plan,
  old: Plan | undefined,
  items: Summary[],
  events: Receipt[],
  now: string,
  timezone = "Asia/Ho_Chi_Minh",
  cards?: Pick<Dashboard, "words" | "rules">,
): Plan {
  const title = titles(items);
  let next: Plan;
  let issues: { message: string }[];
  if (input.op === "save") {
    // The day plan belongs to its own operation. An ordinary save carries it along.
    const { exceptions, agenda } = current;
    next = {
      ...input.plan,
      ...(exceptions && { exceptions }),
      ...(agenda && { agenda }),
    };
    issues = [
      ...checkPlan(next, items, events, current),
      ...checkChange(current, next, input.unlocked, now, title),
    ];
  } else if (input.op === "exam") {
    const { goalId, examDate } = input;
    if (!current.goals.some((g) => g.id === goalId))
      throw new StudyError("Không tìm thấy mục tiêu.", 404);
    if (examDate && examDate < now) throw new StudyError("Ngày thi đã qua.");
    next = {
      ...current,
      goals: current.goals.map((g) =>
        g.id === goalId ? { ...g, examDate: examDate ?? undefined } : g,
      ),
    };
    issues = [];
  } else if (input.op === "agenda") {
    if (input.date !== now)
      throw new StudyError("Đã sang ngày mới. Hãy xem lại lịch.", 409);
    const { agenda, blockers } = buildAgenda({
      plan: current,
      items,
      events,
      today: now,
      timezone,
      minutes: input.minutes,
      ...cards,
    });
    if (agendaKeys(agenda).join() !== input.expected.join())
      throw new StudyError("Lịch sử học vừa đổi. Hãy xem lại lịch.", 409);
    next = {
      ...current,
      exceptions: { ...current.exceptions, [now]: input.minutes },
      agenda,
    };
    issues = blockers.map((message) => ({ message }));
  } else {
    if (!old) throw new StudyError("Không tìm thấy phiên bản.", 404);
    // Going back never moves an exam date. That has its own confirmed action.
    const exams = new Map(current.goals.map((g) => [g.id, g.examDate]));
    next = {
      ...old,
      goals: old.goals.map((g) =>
        exams.has(g.id) ? { ...g, examDate: exams.get(g.id) } : g,
      ),
    };
    issues = checkPlan(next, items, events, old);
  }
  if (issues.length) throw new StudyError(issues[0].message);
  if (!describeChanges(current, next, title).length)
    throw new StudyError("Lộ trình không có thay đổi.");
  return next;
}

// What is stored for each version. The document adds ID, version and time.
type Stored = { op: PlanInput["op"]; restored?: number; plan: Plan };
const revision = (doc: Doc<Stored>): Revision => ({
  id: doc.id,
  version: doc.version,
  at: doc.at,
  ...doc.value,
});

export const planRevisions = async (actor: Actor) =>
  (await docVersions<Stored>(actor, "plan")).map(revision);

export async function currentPlan(actor: Actor): Promise<Revision | null> {
  const doc = await latestDoc<Stored>(actor, "plan");
  return doc ? revision(doc) : null;
}

export async function savePlan(
  actor: Actor,
  input: PlanInput,
): Promise<Revision> {
  const doc = await saveDoc<Stored>(actor, "plan", input, async (current) => {
    const old =
      input.op === "restore"
        ? (await planRevisions(actor)).find((r) => r.version === input.version)
        : undefined;
    const [catalog, { value: settings }, words] = await Promise.all([
      studyCatalog(actor),
      settingsFor(actor),
      activeWords(actor),
    ]);
    return {
      op: input.op,
      ...(input.op === "restore" ? { restored: input.version } : {}),
      plan: buildPlan(
        input,
        current?.plan ?? emptyPlan,
        old?.plan,
        catalog.entries.map((e) => e.lesson.item),
        await historyFor(actor),
        todayIn(settings.timezone),
        settings.timezone,
        {
          words: words.map(wordCardOf),
          rules: (await rulesFor(actor, words)).rules,
        },
      ),
    };
  });
  return revision(doc);
}

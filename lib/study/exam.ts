import { z } from "zod";
import type { Receipt, Summary } from "./types";

// A syllabus written down by the owner from a public source, versioned, with weights.
export type Part = {
  id: string;
  name: string;
  // Percent. All parts of a version add up to 100.
  weight: number;
  required: boolean;
  topics: string[];
  // Questions drawn from this part in a mock exam.
  questions: number;
};
export type Blueprint = {
  name: string;
  organisation: string;
  code: string;
  source: string;
  effectiveOn: string;
  type: "theory" | "practical" | "mixed";
  goalId?: string;
  minutes: number;
  // Set by the owner together with where the number comes from.
  passMark?: { percent: number; source: string };
  parts: Part[];
  archived?: boolean;
};
export const examTypes = {
  theory: "Lý thuyết",
  practical: "Thực hành",
  mixed: "Hỗn hợp",
};
export const errorKinds = {
  knowledge: "Kiến thức",
  reading: "Hiểu câu",
  slip: "Thao tác",
  time: "Quản lý thời gian",
  none: "Chưa phân loại",
};
export type ErrorKind = keyof typeof errorKinds;

export type Question = {
  id: string;
  topicId: string;
  quizId: string;
  version: number;
  partId: string;
  prompt: string;
  choices: string[];
};
export type MockRun = {
  examKey: string;
  examVersion: number;
  name: string;
  digest: string;
  startedAt: string;
  deadline: string;
  // Weights are pinned, a later syllabus never moves an old score.
  parts: Pick<Part, "id" | "name" | "weight" | "required">[];
  questions: Question[];
  answers: Record<string, string>;
  // Set once, when handed in or when the time is up.
  result?: MockResult;
  labels?: Record<string, ErrorKind>;
};
export type MockResult = {
  finishedAt: string;
  timedOut: boolean;
  // Null when a required part has no question.
  score: number | null;
  parts: { id: string; correct: number; total: number }[];
  key: Record<string, { answer: string; explanation: string }>;
};
export type RunSummary = {
  id: string;
  version: number;
  examKey: string;
  examVersion: number;
  name: string;
  startedAt: string;
  deadline: string;
  finishedAt?: string;
  score?: number | null;
  wrong?: number;
  total: number;
};

const text = (max: number) => z.string().trim().min(1).max(max);
const topic = z.string().regex(/^topic-[a-z0-9-]+$/).max(80);
export const blueprint = z
  .object({
    name: text(120),
    organisation: text(120),
    code: text(60),
    source: z.url({ protocol: /^https$/ }).max(500),
    effectiveOn: z.iso.date(),
    type: z.enum(["theory", "practical", "mixed"]),
    goalId: z.uuid().optional(),
    minutes: z.number().int().min(1).max(600),
    passMark: z
      .object({ percent: z.number().min(0).max(100), source: text(300) })
      .strict()
      .optional(),
    archived: z.boolean().optional(),
    parts: z
      .array(
        z
          .object({
            id: z.uuid(),
            name: text(120),
            weight: z.number().min(0).max(100),
            required: z.boolean(),
            topics: z.array(topic).max(300),
            questions: z.number().int().min(0).max(100),
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict();

export const totalWeight = (parts: Pick<Part, "weight">[]) =>
  Math.round(parts.reduce((n, p) => n + p.weight, 0) * 100) / 100;

export function checkBlueprint(b: Blueprint, items: Summary[]) {
  const issues: string[] = [];
  const total = totalWeight(b.parts);
  if (total !== 100)
    issues.push(`Tổng trọng số đang là ${total}%, cần đúng 100%.`);
  if (new Set(b.parts.map((p) => p.id)).size !== b.parts.length)
    issues.push("Hai phần trùng mã.");
  const known = new Set(items.map((i) => i.id));
  for (const p of b.parts) {
    if (new Set(p.topics).size !== p.topics.length)
      issues.push(`Phần “${p.name}” có bài lặp.`);
    if (p.topics.some((id) => !known.has(id)))
      issues.push(`Phần “${p.name}” có bài không còn trong kho.`);
  }
  return issues;
}

export function describeBlueprint(
  before: Blueprint | undefined,
  after: Blueprint,
  title: (id: string) => string,
) {
  const out: string[] = [];
  if (!before) out.push(`Tạo đề cương “${after.name}”`);
  else {
    const names = {
      name: "Tên",
      organisation: "Tổ chức",
      code: "Mã",
      source: "Nguồn",
      effectiveOn: "Ngày hiệu lực",
      minutes: "Số phút",
    } as const;
    for (const key of Object.keys(names) as (keyof typeof names)[])
      if (before[key] !== after[key])
        out.push(`${names[key]}: ${before[key]} → ${after[key]}`);
    if (before.type !== after.type)
      out.push(`Loại thi: ${examTypes[before.type]} → ${examTypes[after.type]}`);
    if (before.goalId !== after.goalId) out.push("Đổi mục tiêu được gắn");
  }
  const old = new Map(before?.parts.map((p) => [p.id, p]));
  for (const p of after.parts) {
    const o = old.get(p.id);
    old.delete(p.id);
    if (!o) {
      out.push(`Thêm phần “${p.name}” ${p.weight}%, ${p.topics.length} bài`);
      continue;
    }
    if (o.name !== p.name) out.push(`Phần “${o.name}” → “${p.name}”`);
    if (o.weight !== p.weight)
      out.push(`“${p.name}”: ${o.weight}% → ${p.weight}%`);
    for (const id of p.topics)
      if (!o.topics.includes(id)) out.push(`“${p.name}” thêm ${title(id)}`);
    for (const id of o.topics)
      if (!p.topics.includes(id)) out.push(`“${p.name}” bỏ ${title(id)}`);
    if (o.questions !== p.questions)
      out.push(`“${p.name}”: ${o.questions} → ${p.questions} câu`);
    if (o.required !== p.required)
      out.push(`“${p.name}” ${p.required ? "thành bắt buộc" : "thành tùy chọn"}`);
  }
  for (const p of old.values()) out.push(`Bỏ phần “${p.name}”`);
  return out;
}

// Part percentages times weight, rounded once at the end. Unanswered counts as wrong.
export function scoreRun(
  run: Pick<MockRun, "parts" | "questions" | "answers">,
  key: Record<string, { answer: string }>,
) {
  const parts = run.parts.map((p) => {
    const own = run.questions.filter((q) => q.partId === p.id);
    return {
      id: p.id,
      correct: own.filter((q) => run.answers[q.id] === key[q.id].answer).length,
      total: own.length,
    };
  });
  const missing = run.parts.some(
    (p, i) => p.required && p.weight > 0 && !parts[i].total,
  );
  const used = run.parts.filter((_, i) => parts[i].total);
  const weight = used.reduce((n, p) => n + p.weight, 0);
  const sum = run.parts.reduce(
    (n, p, i) =>
      parts[i].total ? n + (parts[i].correct / parts[i].total) * p.weight : n,
    0,
  );
  return {
    parts,
    score: missing || !weight ? null : Math.round((100 * sum) / weight),
  };
}

export type LabStatus = "none" | "failed" | "passed";
// The latest attempt decides. Every check has to be ticked.
export function labStatus(events: Receipt[], labId: string): LabStatus {
  const last = events
    .filter((e) => e.kind === "lab" && e.lab?.id === labId)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  return !last ? "none" : last.correct ? "passed" : "failed";
}

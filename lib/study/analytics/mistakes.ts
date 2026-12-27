import { isTyped } from "../practice";
import { addDays, dayFormatter } from "../review";
import { langOf, normalizeTyping, type Receipt } from "../types";

export type MistakeKind =
  | "forgot"
  | "suffix"
  | "ie-ei"
  | "double-letter"
  | "silent-letter"
  | "transposition"
  | "vowel"
  | "missing"
  | "extra"
  | "other";

export const MISTAKE_INFO: Record<MistakeKind, { label: string; hint: string }> = {
  forgot: { label: "Quên từ", hint: "Bỏ trống hoặc gõ khác hẳn đáp án." },
  suffix: { label: "Sai đuôi từ", hint: "Nhầm -tion/-sion, -ance/-ence, -able/-ible, -er/-or…" },
  "ie-ei": { label: "Nhầm ie / ei", hint: "Ví dụ: recieve → receive." },
  "double-letter": { label: "Chữ đôi", hint: "Thiếu hoặc thừa chữ cái đôi, ví dụ: adress → address." },
  "silent-letter": { label: "Chữ câm", hint: "Bỏ sót chữ không đọc, ví dụ: nife → knife, lisen → listen." },
  transposition: { label: "Đảo chữ", hint: "Hai chữ cạnh nhau bị đảo chỗ, ví dụ: freind → friend." },
  vowel: { label: "Nhầm nguyên âm", hint: "Gõ sai a/e/i/o/u, ví dụ: seperate → separate." },
  missing: { label: "Thiếu chữ", hint: "Thiếu một chữ cái." },
  extra: { label: "Thừa chữ", hint: "Thừa một chữ cái." },
  other: { label: "Lỗi khác", hint: "Sai nhiều chữ cái." },
};

export const MISTAKE_ORDER: MistakeKind[] = [
  "forgot",
  "suffix",
  "ie-ei",
  "double-letter",
  "silent-letter",
  "transposition",
  "vowel",
  "missing",
  "extra",
  "other",
];

const VOWELS = new Set("aeiouy");

const SUFFIX_PAIRS: [string, string][] = [
  ["tion", "sion"],
  ["ance", "ence"],
  ["ant", "ent"],
  ["able", "ible"],
  ["ary", "ery"],
  ["er", "or"],
  ["ise", "ize"],
  ["ful", "full"],
  ["ly", "lly"],
  ["cy", "sy"],
];

function isSilentAt(w: string, i: number): boolean {
  const c = w[i];
  const prev = w[i - 1] ?? "";
  const next = w[i + 1] ?? "";
  switch (c) {
    case "k":
      return next === "n" && i === 0;
    case "w":
      return next === "r" || (next === "h" && w[i + 2] === "o");
    case "b":
      return prev === "m" || next === "t";
    case "h":
      return prev === "g" || prev === "r" || prev === "w" || (i === 0 && "oe".includes(next));
    case "e":
      return i === w.length - 1 && w.length > 2;
    case "t":
      return (prev === "s" && (next === "l" || next === "e" || next === "n")) || next === "c";
    case "n":
      return prev === "m" && i === w.length - 1;
    case "p":
      return i === 0 && "snt".includes(next);
    case "l":
      return "aou".includes(prev) && "kmdf".includes(next);
    case "g":
      return next === "n" || next === "h";
    case "u":
      return prev === "g" && "eiy".includes(next);
    case "c":
      return prev === "s" && "eiy".includes(next);
    case "d":
      return next === "g";
    default:
      return false;
  }
}

function deletionPositions(long: string, short: string): number[] {
  if (long.length !== short.length + 1) return [];
  const out: number[] = [];
  for (let i = 0; i < long.length; i++) {
    if (long.slice(0, i) + long.slice(i + 1) === short) out.push(i);
  }
  return out;
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

export function classifyMistake(target: string, typed: string): MistakeKind {
  const t = normalizeTyping(target);
  const u = normalizeTyping(typed);
  if (u === t) return "other";
  if (u.length === 0) return "forgot";
  const dist = editDistance(t, u);
  if (dist > Math.max(2, Math.ceil(t.length / 2))) return "forgot";

  for (const [a, b] of SUFFIX_PAIRS) {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      if (t.endsWith(x) && u === t.slice(0, t.length - x.length) + y) return "suffix";
    }
  }

  if (t.length === u.length) {
    for (let i = 0; i < t.length - 1; i++) {
      const pair = t.slice(i, i + 2);
      if ((pair === "ie" || pair === "ei") && u === t.slice(0, i) + pair[1] + pair[0] + t.slice(i + 2)) {
        return "ie-ei";
      }
    }
  }

  const missing = deletionPositions(t, u);
  if (missing.some((i) => t[i] === t[i - 1] || t[i] === t[i + 1])) return "double-letter";
  const extra = deletionPositions(u, t);
  if (extra.some((i) => u[i] === u[i - 1] || u[i] === u[i + 1])) return "double-letter";

  if (missing.some((i) => isSilentAt(t, i))) return "silent-letter";

  if (t.length === u.length) {
    const diff: number[] = [];
    for (let i = 0; i < t.length; i++) if (t[i] !== u[i]) diff.push(i);
    if (
      diff.length === 2 &&
      diff[1] === diff[0] + 1 &&
      t[diff[0]] === u[diff[1]] &&
      t[diff[1]] === u[diff[0]]
    ) {
      return "transposition";
    }
    if (diff.length > 0 && diff.every((i) => VOWELS.has(t[i]) && VOWELS.has(u[i]))) return "vowel";
  }

  if (missing.length > 0) return "missing";
  if (extra.length > 0) return "extra";
  return "other";
}

export interface MistakeGroup {
  kind: MistakeKind;
  count: number;
  cardIds: string[];
  example?: { expected: string; typed: string };
}

export interface KeyMistake {
  expected: string;
  typed: string;
  count: number;
}

export interface MistakeReport {
  total: number;
  groups: MistakeGroup[];
  keys: KeyMistake[];
}

/** Tổng hợp 10 nhóm lỗi chính tả tiếng Anh & top 10 cặp phím gõ nhầm từ các lượt gõ trong N ngày gần nhất. */
export function mistakeReport(
  events: readonly Receipt[],
  today: string,
  timezone: string,
  days = 90,
): MistakeReport {
  const dayOf = dayFormatter(timezone);
  const from = addDays(today, -(days - 1));

  interface Acc {
    count: number;
    perCard: Map<string, number>;
    example?: MistakeGroup["example"];
    at: string;
  }
  const groups = new Map<MistakeKind, Acc>();
  const keys = new Map<string, number>();
  let total = 0;

  for (const e of events) {
    if (e.pending || langOf(e.track) !== "en") continue;
    if (dayOf(e.at) < from) continue;
    if (e.kind !== "practice" && e.kind !== "typing") continue;
    if (e.practice) {
      for (const k of e.practice.wrongKeys ?? []) {
        keys.set(k, (keys.get(k) ?? 0) + 1);
      }
      if (e.practice.phase !== "test" || !isTyped(e.practice.mode)) continue;
    }
    if (e.correct !== false || !e.answer || e.response === undefined) continue;
    const cardId = e.cardId ?? e.topicId;
    total++;
    const kind = classifyMistake(e.answer, e.response);
    const g: Acc = groups.get(kind) ?? { count: 0, perCard: new Map(), at: "" };
    g.count++;
    g.perCard.set(cardId, (g.perCard.get(cardId) ?? 0) + 1);
    if (e.at >= g.at) {
      g.at = e.at;
      g.example = { expected: e.answer, typed: e.response };
    }
    groups.set(kind, g);
  }

  return {
    total,
    groups: MISTAKE_ORDER.flatMap((kind) => {
      const g = groups.get(kind);
      if (!g) return [];
      const cardIds = [...g.perCard.entries()]
        .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
        .map(([id]) => id);
      return [{ kind, count: g.count, cardIds, example: g.example }];
    }).sort((x, y) => y.count - x.count),
    keys: [...keys.entries()]
      .map(([pair, count]) => {
        const idx = pair.indexOf(">");
        return { expected: idx >= 0 ? pair.slice(0, idx) : "", typed: idx >= 0 ? pair.slice(idx + 1) : "", count };
      })
      .filter((k) => k.typed !== "")
      .sort((x, y) => y.count - x.count || (x.expected + x.typed).localeCompare(y.expected + y.typed))
      .slice(0, 10),
  };
}

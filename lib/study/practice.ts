import {
  normalizeTyping,
  shuffle,
  termPattern,
  type Lesson,
  type PracticeDetail,
  type PracticeMode,
  type Receipt,
} from "./types";

type Card = NonNullable<Lesson["card"]>;
// A missed card comes back after at most three others, at most three times.
const GAP = 3;
const MAX_RETRIES = 3;

export const modeNames: Record<PracticeMode, string> = {
  recall: "Nhớ từ nghĩa",
  cloze: "Điền vào câu",
  listen: "Nghe rồi gõ",
  pinyin: "Gõ Pinyin",
};

const pinyin = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/[\s'’\-·]/g, "");
export const answerOf = (card: Card, mode: PracticeMode) =>
  mode === "pinyin" ? card.pronunciation : card.term;

export function checkTyping(card: Card, detail: PracticeDetail, typed: string) {
  const answer = answerOf(card, detail.mode);
  // Dictionary Pinyin: tones and ü count, spacing does not. “ní hǎo” is not “nǐ hǎo”.
  if (detail.mode === "pinyin") return pinyin(answer) === pinyin(typed);
  return (
    normalizeTyping(answer, detail.exact) === normalizeTyping(typed, detail.exact)
  );
}

export type Piece = { type: "ok" | "missing" | "extra"; text: string };
// Longest common subsequence. Neighbours of one type are kept together.
export function diffTokens(a: string[], b: string[]) {
  const same = (x: string, y: string) =>
    normalizeTyping(x) === normalizeTyping(y);
  const table = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; --i)
    for (let j = b.length - 1; j >= 0; --j)
      table[i][j] = same(a[i], b[j])
        ? table[i + 1][j + 1] + 1
        : Math.max(table[i + 1][j], table[i][j + 1]);
  const runs: { type: Piece["type"]; tokens: string[] }[] = [];
  const add = (type: Piece["type"], token: string) => {
    const last = runs.at(-1);
    if (last?.type === type) last.tokens.push(token);
    else runs.push({ type, tokens: [token] });
  };
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length)
    if (i < a.length && j < b.length && same(a[i], b[j])) {
      add("ok", a[i++]);
      ++j;
    } else if (
      j < b.length &&
      (i >= a.length || table[i][j + 1] > table[i + 1][j])
    )
      add("extra", b[j++]);
    else add("missing", a[i++]);
  return runs;
}
// By whole characters, so Hanzi and accents stay intact.
export const diff = (expected: string, typed: string): Piece[] =>
  diffTokens([...expected.normalize("NFC")], [...typed.normalize("NFC")]).map(
    ({ type, tokens }) => ({ type, text: tokens.join("") }),
  );
export const matched = (pieces: Piece[]) =>
  pieces.reduce((n, p) => n + (p.type === "ok" ? [...p.text].length : 0), 0);

type Slot = { topicId: string; phase: "copy" | "test"; retries: number };
export type SessionState = {
  id: string;
  mode: PracticeMode;
  topics: string[];
  startedAt: string;
  queue: Slot[];
  // The card whose right answer must be typed once before going on.
  correcting?: string;
  answered: Receipt[];
};

export function startSession(
  id: string,
  mode: PracticeMode,
  topics: string[],
  copy: boolean,
  startedAt: string,
): SessionState {
  const slot = (phase: Slot["phase"]) => (topicId: string) => ({
    topicId,
    phase,
    retries: 0,
  });
  return {
    id,
    mode,
    topics,
    startedAt,
    queue: [
      ...(copy ? topics.map(slot("copy")) : []),
      ...shuffle(topics, id).map(slot("test")),
    ],
    answered: [],
  };
}

// The queue is never stored. It follows from the first answer and every one after it.
export function advance(state: SessionState, receipt: Receipt): SessionState {
  const { phase } = receipt.practice!;
  const answered = [...state.answered, receipt];
  if (phase === "correction")
    return state.correcting === receipt.topicId
      ? {
          ...state,
          answered,
          correcting: receipt.correct ? undefined : state.correcting,
        }
      : { ...state, answered };
  const [current, ...rest] = state.queue;
  // Two machines answered the same step: both answers stay, the position moves once.
  if (current?.topicId !== receipt.topicId || current.phase !== phase)
    return { ...state, answered };
  if (phase === "copy" || receipt.correct)
    return { ...state, answered, queue: rest, correcting: undefined };
  if (current.retries < MAX_RETRIES)
    rest.splice(GAP, 0, { ...current, retries: current.retries + 1 });
  return { ...state, answered, queue: rest, correcting: receipt.topicId };
}

export function sessions(events: Receipt[]): SessionState[] {
  const groups = new Map<string, Receipt[]>();
  for (const e of events.toReversed())
    if (e.kind === "practice" && e.practice) {
      const { session } = e.practice;
      groups.set(session, [...(groups.get(session) ?? []), e]);
    }
  return [...groups].flatMap(([id, list]) => {
    list.sort((a, b) => a.at.localeCompare(b.at));
    const first = list.find((e) => e.practice!.start);
    if (!first) return [];
    const { mode, start } = first.practice!;
    return list.reduce(
      advance,
      startSession(id, mode, start!.topics, start!.copy, first.at),
    );
  });
}
export const isDone = (s: SessionState) => !s.queue.length && !s.correcting;

export type SessionReport = {
  tested: number;
  firstTry: number;
  hinted: number;
  ms: number;
  // Null when there is no typing time to divide by.
  speed: number | null;
  hard: string[];
};
export function report(state: SessionState, chinese: boolean): SessionReport {
  const tests = state.answered.filter((e) => e.practice!.phase === "test");
  const first = new Map<string, Receipt>();
  for (const e of tests) if (!first.has(e.topicId)) first.set(e.topicId, e);
  const ms = state.answered.reduce((n, e) => n + e.practice!.ms, 0);
  // Characters that were right, copying and retries included: this is typing speed only.
  const chars = state.answered.reduce(
    (n, e) => n + matched(diff(e.answer ?? "", e.response ?? "")),
    0,
  );
  return {
    tested: first.size,
    firstTry: [...first.values()].filter((e) => e.correct).length,
    hinted: tests.filter((e) => e.practice!.hinted).length,
    ms,
    speed:
      ms >= 1000 && chars
        ? Math.round((chars / (chinese ? 1 : 5) / ms) * 60_000)
        : null,
    hard: [...first.values()].filter((e) => !e.correct).map((e) => e.topicId),
  };
}

// Cards whose most recent first try was wrong.
export function weakTopics(events: Receipt[]) {
  const last = new Map<string, boolean>();
  for (const s of sessions(events).sort((a, b) =>
    a.startedAt.localeCompare(b.startedAt),
  )) {
    const seen = new Set<string>();
    for (const e of s.answered)
      if (e.practice!.phase === "test" && !seen.has(e.topicId)) {
        seen.add(e.topicId);
        last.set(e.topicId, !!e.correct);
      }
  }
  return new Set([...last].filter(([, ok]) => !ok).map(([id]) => id));
}

// The sentence with every form of the answer hidden, or nothing if it is not there.
export function mask(card: Card) {
  const hidden = card.context.replace(termPattern(card.term), "______");
  return hidden === card.context || hidden === "______" ? undefined : hidden;
}
// One more character than what is already right.
export function hint(answer: string, typed: string) {
  const a = [...answer],
    b = [...typed];
  let i = 0;
  while (i < b.length && i < a.length && normalizeTyping(a[i]) === normalizeTyping(b[i])) ++i;
  return a.slice(0, i + 1).join("");
}

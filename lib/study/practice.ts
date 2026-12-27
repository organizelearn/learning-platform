import {
  normalizeTyping,
  shuffle,
  termPattern,
  type Card,
  type PracticeDetail,
  type PracticeMode,
  type Receipt,
} from "./types";

// A missed card comes back after at most three others, at most three times.
const GAP = 3;
const MAX_RETRIES = 3;

export const typedModes = ["copy", "recall", "cloze", "listen", "pinyin"] as const satisfies PracticeMode[];
export const isTyped = (mode: PracticeMode) => mode === "topic" || (typedModes as readonly string[]).includes(mode);
export const modeNames: Record<PracticeMode, string> = {
  topic: "Học theo chủ đề",
  copy: "Chép từ",
  recall: "Nhớ từ nghĩa",
  cloze: "Điền vào câu",
  listen: "Nghe rồi gõ",
  pinyin: "Gõ Pinyin",
  meaning: "Đoán nghĩa theo câu",
  wordFamily: "Từ cùng họ",
  synonyms: "Từ đồng nghĩa",
  collocations: "Cụm từ hay đi cùng",
};

const pinyin = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/[\s'’\-·]/g, "");
// Everything that counts as right.
const answersOf = (card: Card, mode: PracticeMode): string[] => {
  if (mode === "pinyin") return card.pronunciation ? [card.pronunciation] : [];
  if (mode === "meaning") return [card.meaning];
  return mode === "wordFamily" || mode === "synonyms" || mode === "collocations" ? (card[mode] ?? []) : [card.term];
};
export const answerOf = (card: Card, mode: PracticeMode) => answersOf(card, mode).join(" · ");
export const fits = (card: Card, mode: PracticeMode) =>
  answersOf(card, mode).length > 0 && (mode !== "meaning" || termPattern(card.term).test(card.context));

/**
 * Up to three wrong choices, taken only from what was approved for other cards. Nothing is made up,
 * and a word that belongs with this card on either side is never offered as wrong.
 */
export function choicesFor(card: Card, mode: PracticeMode, others: Card[], seed: string): string[] | undefined {
  if (isTyped(mode)) return undefined;
  const own = answersOf(card, mode);
  if (!own.length) return undefined;
  const plain = (s: string) => normalizeTyping(s);
  const words = (c: Card) => [c.term, ...(c.synonyms ?? []), ...(c.wordFamily ?? [])].map(plain);
  const mine = new Set([...own, ...(mode === "meaning" ? [] : words(card))].map(plain));
  const wrong: string[] = [];
  for (const other of shuffle(others, seed + card.id)) {
    if (other.id === card.id || words(other).includes(plain(card.term)) || words(card).includes(plain(other.term))) continue;
    const next = answersOf(other, mode).find((a) => !mine.has(plain(a)));
    if (!next) continue;
    mine.add(plain(next));
    if (wrong.push(next) === 3) break;
  }
  if (!wrong.length) return undefined;
  return shuffle([shuffle(own, seed + card.id)[0], ...wrong], seed + "o" + card.id);
}

export function checkTyping(card: Card, detail: PracticeDetail, typed: string) {
  if (!isTyped(detail.mode))
    return answersOf(card, detail.mode).some((a) => normalizeTyping(a) === normalizeTyping(typed));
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

// `cardId` is missing in sessions from before a lesson could have several cards.
type Slot = { topicId: string; cardId?: string; phase: "copy" | "test"; retries: number };
// Names a card inside a session: by itself, or by its lesson in an older session.
export const slotKey = (s: { topicId: string; cardId?: string }) => s.cardId ?? s.topicId;
export type SessionState = {
  id: string;
  mode: PracticeMode;
  topics: string[];
  cards?: string[];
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
  cards?: string[],
): SessionState {
  const all = topics.map((topicId, i) => ({ topicId, ...(cards ? { cardId: cards[i] } : {}) }));
  const slot = (phase: Slot["phase"]) => (card: (typeof all)[number]) => ({
    ...card,
    phase,
    retries: 0,
  });
  return {
    id,
    mode,
    topics,
    ...(cards ? { cards } : {}),
    startedAt,
    queue: [
      ...(copy || mode === "copy" ? all.map(slot("copy")) : []),
      // Keep the same gap between seeing each model and recalling it.
      ...(mode === "copy" ? [] : mode === "topic" ? all : shuffle(all, id)).map(slot("test")),
    ],
    answered: [],
  };
}

// The card of an answer, named the way this session names its cards.
export const keyIn = (state: Pick<SessionState, "cards">, e: Receipt) =>
  state.cards ? slotKey(e) : e.topicId;

// The queue is never stored. It follows from the first answer and every one after it.
export function advance(state: SessionState, receipt: Receipt): SessionState {
  const { phase } = receipt.practice!;
  const card = keyIn(state, receipt);
  const answered = [...state.answered, receipt];
  if (phase === "correction")
    return state.correcting === card
      ? {
          ...state,
          answered,
          correcting: receipt.correct ? undefined : state.correcting,
        }
      : { ...state, answered };
  const [current, ...rest] = state.queue;
  // Two machines answered the same step: both answers stay, the position moves once.
  if (!current || slotKey(current) !== card || current.phase !== phase)
    return { ...state, answered };
  if (phase === "copy" || receipt.correct)
    return { ...state, answered, queue: rest, correcting: undefined };
  // Topic practice ends only after an independent recall of every word.
  if (state.mode === "topic") {
    rest.splice(GAP, 0, { ...current, retries: current.retries + 1 });
    return { ...state, answered, queue: rest };
  }
  if (current.retries < MAX_RETRIES)
    rest.splice(GAP, 0, { ...current, retries: current.retries + 1 });
  // A word that was only chosen has nothing to type again.
  return { ...state, answered, queue: rest, correcting: isTyped(receipt.practice!.mode) ? card : undefined };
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
      startSession(id, mode, start!.topics, start!.copy, first.at, start!.cards),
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
  // A session that only copies has no test, so its copies are what there is to count.
  const counted = state.mode === "copy" ? "copy" : "test";
  const tests = state.answered.filter((e) => e.practice!.phase === counted);
  const first = new Map<string, Receipt>();
  for (const e of tests) {
    const card = keyIn(state, e);
    if (!first.has(card)) first.set(card, e);
  }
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
      isTyped(state.mode) && ms >= 1000 && chars
        ? Math.round((chars / (chinese ? 1 : 5) / ms) * 60_000)
        : null,
    hard: [...first].filter(([, e]) => !e.correct).map(([card]) => card),
  };
}

// Cards whose most recent first try was wrong, by card ID.
export function weakCards(events: Receipt[]) {
  const last = new Map<string, boolean>();
  for (const s of sessions(events).sort((a, b) =>
    a.startedAt.localeCompare(b.startedAt),
  )) {
    const seen = new Set<string>();
    for (const e of s.answered)
      if (e.practice!.phase === "test" && !seen.has(slotKey(e))) {
        seen.add(slotKey(e));
        last.set(slotKey(e), !!e.correct);
      }
  }
  return new Set([...last].filter(([, ok]) => !ok).map(([id]) => id));
}

// The sentence with every form of the answer hidden, or nothing if it is not there.
export function mask(card: Card) {
  if (card.cloze && /_{3,}/.test(card.cloze)) return card.cloze;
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

import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";
import { isTyped, sessions } from "./practice";
import type { Receipt } from "./types";

// Rules carried over from LearnAndType (core/srs.ts), on calendar days of the study time zone.
export const SRS_VERSION = "ts-fsrs 5.4.2";
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
const MAX_BOX = BOX_DAYS.length - 1;

export type Srs = {
  // 0 is a word that was never tested.
  box: number;
  correct: number;
  wrong: number;
  dueOn: string;
  lastSeenOn: string;
  firstLearnedAt?: string;
  masteredAt?: string;
  // Present once FSRS has scheduled the card.
  stability?: number;
  difficulty?: number;
  reps?: number;
  lapses?: number;
  fsrsState?: number;
  scheduledDays?: number;
  lastReviewOn?: string;
};
// streak: Nhớ/Quên. leitner and fsrs: typed answers. keep: an imported card that waits for a choice.
export type Algorithm = "streak" | "leitner" | "fsrs" | "keep";
export type Rule = {
  algorithm: Algorithm;
  // The state that was taken over. Only answers after `asOf` are counted on top of it.
  base?: Srs;
  asOf: string;
  engine?: string;
};
export type Rules = Record<string, Rule>;
export const algorithmNames: Record<Algorithm, string> = {
  streak: "Tự chấm Nhớ/Quên",
  leitner: "Gõ, năm hộp Leitner",
  fsrs: "Gõ, FSRS",
  keep: "Giữ hạn cũ",
};

export type Answer = {
  correct: boolean;
  hinted: boolean;
  // Left out for Chinese: the speed limits were only tuned for English keys.
  ms?: number;
  length?: number;
  errors?: number;
  // Choosing is easier than recalling, so it never counts as Easy.
  choice?: boolean;
};
const addDays = (day: string, n: number) => {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
};
const noon = (day: string) => new Date(day + "T12:00:00Z");

export const emptySrs = (day: string): Srs => ({
  box: 0,
  correct: 0,
  wrong: 0,
  dueOn: day,
  lastSeenOn: day,
});
export const isDue = (s: Srs, day: string) => s.box > 0 && s.dueOn <= day;

function withBox(s: Srs, box: number, day: string, at: string): Srs {
  return {
    ...s,
    box,
    dueOn: addDays(day, BOX_DAYS[box]),
    masteredAt: box >= 4 ? (s.masteredAt ?? at) : undefined,
  };
}

const scheduler = fsrs({
  enable_fuzz: false,
  enable_short_term: false,
  maximum_interval: 365,
});
export function gradeFor(a: Answer): Grade {
  if (!a.correct) return Rating.Again;
  if (a.hinted || (a.errors ?? 0) > 0) return Rating.Hard;
  const length = Math.max(1, a.length ?? 5);
  if (a.ms !== undefined && a.ms > 4000 + 600 * length) return Rating.Hard;
  if (a.ms !== undefined && a.ms < 1500 + 250 * length)
    return a.choice ? Rating.Good : Rating.Easy;
  return Rating.Good;
}
// For a copied sentence or paragraph.
export function gradeForAccuracy(accuracy: number, hinted = false): Grade {
  if (accuracy < 85) return Rating.Again;
  if (accuracy < 98 || hinted) return Rating.Hard;
  return accuracy >= 100 ? Rating.Easy : Rating.Good;
}
export function boxForInterval(days: number) {
  for (let box = 2; box <= MAX_BOX; ++box)
    if (days < BOX_DAYS[box]) return box - 1;
  return MAX_BOX;
}
export function toCard(s: Srs, day: string): Card {
  if (s.stability !== undefined && s.difficulty !== undefined)
    return {
      due: noon(s.dueOn),
      stability: s.stability,
      difficulty: s.difficulty,
      elapsed_days: 0,
      scheduled_days: s.scheduledDays ?? 0,
      learning_steps: 0,
      reps: s.reps ?? 0,
      lapses: s.lapses ?? 0,
      state: s.fsrsState ?? State.Review,
      last_review: noon(s.lastReviewOn ?? s.lastSeenOn),
    };
  if (s.box <= 1 && !(s.correct + s.wrong)) return createEmptyCard(noon(day));
  // Known only as a Leitner box: take its interval as the strength.
  const interval = BOX_DAYS[Math.max(1, Math.min(MAX_BOX, s.box))];
  const start = addDays(s.dueOn, -interval);
  return {
    due: noon(s.dueOn),
    stability: interval,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: interval,
    learning_steps: 0,
    reps: s.correct,
    lapses: 0,
    state: State.Review,
    last_review: noon(s.lastSeenOn < start ? s.lastSeenOn : start),
  };
}
function withFsrs(s: Srs, previous: Srs, grade: Grade, day: string, at: string) {
  const { card } = scheduler.next(toCard(previous, day), noon(day), grade);
  const days = Math.max(1, Math.round(card.scheduled_days));
  const box = boxForInterval(days);
  return {
    ...s,
    box,
    dueOn: addDays(day, days),
    masteredAt: box >= 4 ? (s.masteredAt ?? at) : undefined,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    fsrsState: card.state,
    scheduledDays: days,
    lastReviewOn: day,
  };
}

// One first try. Early right answers are kept as practice but never move the date.
export function applyAnswer(
  previous: Srs,
  answer: Answer,
  day: string,
  at: string,
  algorithm: "leitner" | "fsrs",
): Srs {
  const fresh = previous.box <= 0;
  let s: Srs = { ...previous, lastSeenOn: day };
  if (fresh)
    s = { ...withBox(s, 1, day, at), firstLearnedAt: s.firstLearnedAt ?? at };
  if (!answer.correct) {
    s.wrong += 1;
    if (fresh) return s;
    return algorithm === "fsrs"
      ? withFsrs(s, previous, Rating.Again, day, at)
      : withBox(s, 1, day, at);
  }
  s.correct += 1;
  if (fresh || !isDue(previous, day)) return s;
  if (algorithm === "fsrs")
    return withFsrs(s, previous, gradeFor(answer), day, at);
  return answer.hinted
    ? s
    : withBox(s, Math.min(MAX_BOX, previous.box + 1), day, at);
}

// The first test of each card in each session, oldest first. Copying and retries say nothing.
export function firstTests(events: Receipt[]) {
  const cards = new Map<string, Receipt[]>();
  const all = sessions(events)
    .flatMap((s) => {
      const seen = new Set<string>();
      return s.answered.filter((e) => {
        const card = e.cardId ?? e.topicId;
        if (e.practice!.phase !== "test" || !isTyped(e.practice!.mode) || seen.has(card)) return false;
        seen.add(card);
        return e.cardId && e.correct !== undefined;
      });
    })
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  for (const e of all)
    cards.set(e.cardId!, [...(cards.get(e.cardId!) ?? []), e]);
  return cards;
}

export function replaySrs(
  rule: Rule,
  tests: Receipt[],
  dayOf: (at: string) => string,
  chinese: boolean,
): Srs | undefined {
  let state = rule.base;
  if (rule.algorithm !== "leitner" && rule.algorithm !== "fsrs") return state;
  for (const e of tests) {
    if (e.at <= rule.asOf) continue;
    const day = dayOf(e.at);
    state = applyAnswer(
      state ?? emptySrs(day),
      {
        correct: !!e.correct,
        hinted: e.practice!.hinted,
        ...(chinese ? {} : { ms: e.practice!.ms }),
        length: [...(e.answer ?? "")].length,
      },
      day,
      e.at,
      rule.algorithm,
    );
  }
  return state;
}

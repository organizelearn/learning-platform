import { DECK_LIMIT } from "./deck";
import { fits, mask, weakCards } from "./practice";
import { buildDeck } from "./review";
import { cardIdsOf, cardItems, fold, type Card, type Dashboard, type PracticeMode, type Summary } from "./types";

// How far each word of a topic is. Read from the kept answers, nothing is stored apart.
export type WordState = {
  // Tested right at least once, or already on a schedule.
  learned: boolean;
  // Two weeks or more between reviews, as in the report.
  mastered: boolean;
  due: boolean;
  // Wrong at the most recent first try.
  weak: boolean;
  dueOn?: string;
  // The latest practice of any kind, copying too.
  lastAt?: string;
};
const MASTERED = 14;
const NEW: WordState = { learned: false, mastered: false, due: false, weak: false };

export function wordStates(data: Pick<Dashboard, "items" | "words" | "events" | "today" | "timezone" | "rules">) {
  const states = new Map<string, WordState>();
  const change = (id: string, more: Partial<WordState>) => states.set(id, { ...(states.get(id) ?? NEW), ...more });
  for (const e of data.events) {
    if (e.cardId && e.practice && e.at > (states.get(e.cardId)?.lastAt ?? "")) change(e.cardId, { lastAt: e.at });
    if (e.cardId && e.correct && (e.kind === "typing" || e.practice?.phase === "test")) change(e.cardId, { learned: true });
  }
  const { due, later } = buildDeck(cardItems(data), data.events, data.today, data.timezone, data.rules);
  for (const [list, isDue] of [[due, true], [later, false]] as const)
    for (const { cardId, state } of list)
      change(cardId, { learned: true, mastered: state!.interval >= MASTERED, due: isDue, dueOn: state!.dueOn });
  for (const id of weakCards(data.events)) change(id, { weak: true });
  return (cardId: string) => states.get(cardId) ?? NEW;
}
export type StateOf = ReturnType<typeof wordStates>;

export function topicProgress(item: Pick<Summary, "cardId" | "cardIds">, stateOf: StateOf) {
  const words = cardIdsOf(item).map(stateOf);
  const count = (key: "learned" | "mastered" | "due") => words.filter((w) => w[key]).length;
  return { total: words.length, learned: count("learned"), mastered: count("mastered"), due: count("due") };
}

export type WordStatus = "" | "new" | "learned" | "due" | "weak";
export type WordFilter = { status: WordStatus; cefr: string; pos: string; query: string };
export const noFilter: WordFilter = { status: "", cefr: "", pos: "", query: "" };
export const isFiltering = (f: WordFilter) => !!(f.status || f.cefr || f.pos || f.query.trim());
export function filterWords(cards: Card[], stateOf: StateOf, { status, cefr, pos, query }: WordFilter) {
  const wanted = fold(query);
  return cards.filter((card) => {
    const state = stateOf(card.id);
    return (
      (!status || (status === "new" ? !state.learned : state[status])) &&
      (!cefr || card.cefr === cefr) &&
      (!pos || card.partOfSpeech === pos) &&
      fold([card.term, card.meaning, card.pronunciation].join(" ")).includes(wanted)
    );
  });
}

// "due" is remembering from the meaning, with only the words whose day has come.
export type TopicMode = PracticeMode | "due";
/** The words this way of practising has data for. */
export function wordsFor(mode: TopicMode, cards: Card[], stateOf: StateOf) {
  if (mode === "due") return cards.filter((c) => stateOf(c.id).due);
  if (mode === "cloze") return cards.filter((c) => mask(c) !== undefined);
  return cards.filter((c) => fits(c, mode));
}
/**
 * At most `size` of them, the most useful first. Between equals the one left alone the longest comes first,
 * so short sessions go round the whole topic, and then the order of the topic decides.
 */
export function pickWords(mode: TopicMode, cards: Card[], stateOf: StateOf, size: number) {
  const first = mode === "topic" || mode === "copy";
  const rank = (card: Card) => {
    const s = stateOf(card.id);
    // New words are met first. Everything else asks about words that were already met.
    if (first) return !s.learned ? 0 : s.weak ? 1 : s.due ? 2 : s.mastered ? 4 : 3;
    return s.due ? 0 : s.weak ? 1 : !s.learned ? 3 : s.mastered ? 4 : 2;
  };
  return wordsFor(mode, cards, stateOf)
    .map((card) => ({ card, rank: rank(card), at: stateOf(card.id).lastAt ?? "" }))
    .sort((a, b) => a.rank - b.rank || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .slice(0, Math.min(size, mode === "topic" ? DECK_LIMIT : 50))
    .map(({ card }) => card);
}

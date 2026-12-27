import {
  firstTests,
  replaySrs,
  type Algorithm,
  type Rules,
  type Srs,
} from "./srs";
import { cardIdsOf, isChinese, type Card, type Receipt, type Summary } from "./types";

// Days after the 1st, 2nd, … consecutive remembered day. See docs/engineering/learning-engine.md
const INTERVALS = [1, 3, 7, 14, 30];

export type CardState = {
  streak: number;
  interval: number;
  last: string;
  dueOn: string;
  // Not set for the ordinary Nhớ/Quên schedule.
  algorithm?: Algorithm;
  srs?: Srs;
};
// One self-assessment. `event` is the latest correction, `at` stays the time of the first answer.
export type Recall = { at: string; event: Receipt; first: Receipt };
export type DeckItem = {
  item: Summary;
  cardId: string;
  term: string;
  state?: CardState;
  recalls: Recall[];
};
export type ReviewCard = {
  topicId: string;
  title: string;
  // Of the deck this card was read from, if it belongs to one.
  deckVersion?: number;
  card: Card;
};

export function dayFormatter(timezone: string) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (at: string | Date) => {
    const parts = Object.fromEntries(
      format.formatToParts(new Date(at)).map((p) => [p.type, p.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
}

// Calendar days, not 24-hour steps, so a DST change never moves a due date.
export function addDays(day: string, n: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

const newer = (a: Receipt, b: Receipt) =>
  a.at.localeCompare(b.at) || a.id.localeCompare(b.id);

// Folds correction chains into their first answer, grouped by card, oldest first.
export function recallsByCard(events: Receipt[]) {
  const all = events.filter((e) => e.kind === "recall" && e.cardId);
  const byId = new Map(all.map((e) => [e.id, e]));
  const roots = new Map<string, Recall>();
  for (const event of all) {
    let first = event;
    while (first.replaces) {
      const previous = byId.get(first.replaces);
      if (!previous) break;
      first = previous;
    }
    const known = roots.get(first.id);
    if (!known || newer(event, known.event) > 0)
      roots.set(first.id, { at: first.at, event, first });
  }
  const cards = new Map<string, Recall[]>();
  for (const recall of [...roots.values()].sort((a, b) =>
    newer(a.first, b.first),
  )) {
    const id = recall.event.cardId!;
    cards.set(id, [...(cards.get(id) ?? []), recall]);
  }
  return cards;
}

// Only the last self-assessment of each local day moves the schedule.
export function schedule(
  recalls: Recall[],
  dayOf: (at: string) => string,
  initial?: CardState,
): CardState | undefined {
  const days = new Map(
    recalls.map((r) => [dayOf(r.at), r.event.response === "remember"]),
  );
  let state = initial;
  for (const [last, remembered] of days) {
    const streak = remembered ? (state?.streak ?? 0) + 1 : 0;
    const interval = INTERVALS[Math.min(Math.max(streak, 1), 5) - 1];
    state = { streak, interval, last, dueOn: addDays(last, interval) };
  }
  return state;
}

// A card stays in review after its reading is revised, so due dates never silently vanish.
export function reviewAccess(events: Receipt[]) {
  const read = new Set<string>();
  const practised = new Set<string>();
  for (const event of events) {
    if (event.kind === "complete") read.add(event.topicId);
    // Only the submitted card counts, never the full list in practice.start.
    if (event.kind === "practice" && event.practice?.mode === "topic" && event.cardId)
      practised.add(event.topicId + ":" + event.cardId);
  }
  return (topicId: string, cardId: string) =>
    read.has(topicId) || practised.has(topicId + ":" + cardId);
}

/** Cards on a typed schedule move by typing only, so flipping them would change nothing. */
export const flips = (d: DeckItem, rules: Rules) => {
  const next = rules[d.cardId]?.algorithm;
  return !d.state?.algorithm && next !== "leitner" && next !== "fsrs";
};

const fromSrs = (s: Srs, algorithm: Algorithm): CardState => ({
  streak: s.box,
  interval: s.scheduledDays ?? INTERVALS[Math.min(Math.max(s.box, 1), 5) - 1],
  last: s.lastSeenOn,
  dueOn: s.dueOn,
  algorithm,
  srs: s,
});
// Hands the current state of a card to another algorithm. The due date stays the same.
export const toSrs = (s: CardState): Srs =>
  s.srs ?? {
    box: Math.min(Math.max(s.streak, 1), 5),
    correct: s.streak,
    wrong: s.streak ? 0 : 1,
    dueOn: s.dueOn,
    lastSeenOn: s.last,
  };

export function buildDeck(
  items: Summary[],
  events: Receipt[],
  today: string,
  timezone: string,
  rules: Rules = {},
) {
  const dayOf = dayFormatter(timezone);
  const canReview = reviewAccess(events);
  const recalls = recallsByCard(events);
  const tests = Object.keys(rules).length ? firstTests(events) : undefined;
  const due: DeckItem[] = [],
    fresh: DeckItem[] = [],
    later: DeckItem[] = [];
  const cards = items.flatMap((item) =>
    cardIdsOf(item).flatMap((cardId, i) =>
      item.personal || canReview(item.id, cardId)
        ? [{ item, cardId, term: item.terms?.[i] ?? item.keyword }]
        : [],
    ),
  );
  // Every card has its own schedule, also when several belong to one lesson.
  for (const { item, cardId, term } of cards) {
    const history = recalls.get(cardId) ?? [];
    const rule = rules[cardId];
    let state: CardState | undefined;
    if (!rule) state = schedule(history, dayOf);
    else if (rule.algorithm === "streak")
      state = schedule(
        history.filter((r) => r.at > rule.asOf),
        dayOf,
        rule.base && {
          ...fromSrs(rule.base, "streak"),
          algorithm: undefined,
          srs: undefined,
        },
      );
    else {
      const srs = replaySrs(
        rule,
        tests!.get(cardId) ?? [],
        dayOf,
        isChinese(item.track),
      );
      state = srs && fromSrs(srs, rule.algorithm);
    }
    const entry = { item, cardId, term, state, recalls: history };
    if (!state) fresh.push(entry);
    else if (state.dueOn <= today) due.push(entry);
    else later.push(entry);
  }
  const byDate = (a: DeckItem, b: DeckItem) =>
    a.state!.dueOn.localeCompare(b.state!.dueOn) ||
    a.cardId.localeCompare(b.cardId);
  return { due: due.sort(byDate), fresh, later: later.sort(byDate) };
}

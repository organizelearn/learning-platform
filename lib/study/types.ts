import type { Blueprint, RunSummary } from "./exam";
import type { PackId } from "./packs";
import type { Passage, PassageDetail } from "./passage";
import type { Path, Revision } from "./plan";
import type { Game, Settings } from "./settings";
import type { Rules } from "./srs";
import type { Usage } from "./usage";

// The last two hold words the owner added.
export type Track =
  | "TOEIC"
  | "IELTS"
  | "HSK"
  | "FIFO"
  | "Kiến thức"
  | "Tiếng Anh"
  | "Tiếng Trung";
export const isChinese = (track?: Track) =>
  track === "HSK" || track === "Tiếng Trung";
/** The language that is practised. Subjects are read in Vietnamese. */
export type Lang = "en" | "zh" | "vi";
export const langOf = (track?: Track): Lang =>
  isChinese(track) ? "zh" : track === "Kiến thức" || track === "FIFO" ? "vi" : "en";
// What a question trains. The first two need nothing special, the others are marked by the author.
export type QuestionKind = "reading" | "fill" | "grammar" | "error" | "listening";
export type Skill = Exclude<QuestionKind, "fill">;
// Lists on a card that an author approved. Each one opens its own exercise.
export type WordList = "wordFamily" | "synonyms" | "collocations";
export type Summary = {
  id: string;
  title: string;
  track: Track;
  level: string;
  number: number;
  keyword: string;
  minutes: number;
  version: number;
  quiz: boolean;
  revision: string;
  cardId?: string;
  // Only when there are several. The lists have the same order, `cardId` is the first card.
  cardIds?: string[];
  terms?: string[];
  // Left out for one or none, as in older catalogs. `quiz` says whether there is a choice question.
  questionCount?: number;
  // How many of them are typed instead of chosen.
  fills?: number;
  // How many questions or cards have something extra. Left out when there is none.
  skills?: Partial<Record<Skill | WordList, number>>;
  prerequisites?: string[];
  tags?: string[];
  difficulty?: "beginner" | "intermediate" | "advanced";
  color?: string;
  draft?: boolean;
  labs?: { id: string; title: string; minutes: number }[];
  // Sentences that can be typed or translated.
  lines?: number;
  personal?: boolean;
  // Only for a built-in pack from LearnAndType.
  packId?: PackId;
  emoji?: string;
  // Only for a deck of the owner. An answer names this version, and is graded with it.
  deckVersion?: number;
};
export type Lab = {
  id: string;
  version: number;
  title: string;
  minutes: number;
  steps: string[];
  checks: string[];
};
export type Card = {
  id: string;
  version: number;
  term: string;
  meaning: string;
  pronunciation: string;
  context: string;
  contextVi?: string;
  partOfSpeech?: string;
  emoji?: string;
  imageUrl?: string;
  cefr?: string;
  wordFamily?: string[];
  synonyms?: string[];
  collocations?: string[];
  // A sentence with ____ to use instead of hiding the term in the context.
  cloze?: string;
};
export type Question = {
  id: string;
  prompt: string;
  // Empty for a gap to fill in.
  choices: string[];
  version: number;
  type?: "fill";
  skill?: Skill;
  // Read aloud by the machine. Shown only after the answer.
  listen?: string;
};
export const kindOfQuestion = (q: Pick<Question, "type" | "skill">): QuestionKind =>
  q.type === "fill" ? "fill" : (q.skill ?? "reading");
export const wordLists = ["wordFamily", "synonyms", "collocations"] as const;
/** What a lesson can say about its extras before it is opened. */
export function skillsOf(cards: Partial<Record<WordList, string[]>>[], questions: Pick<Question, "type" | "skill">[]): Pick<Summary, "skills"> {
  const skills: NonNullable<Summary["skills"]> = {};
  for (const key of wordLists) {
    const n = cards.filter((c) => c[key]?.length).length;
    if (n) skills[key] = n;
  }
  for (const q of questions)
    if (q.skill && q.type !== "fill") skills[q.skill] = (skills[q.skill] ?? 0) + 1;
  return Object.keys(skills).length ? { skills } : {};
}
export type Lesson = {
  item: Summary;
  reading: string;
  academic?: string;
  general?: string;
  // The first one. All of them are in `cards` and `questions`, which older catalogs do not have.
  card?: Card;
  question?: Question;
  cards?: Card[];
  questions?: Question[];
  source?: string;
  reviewedAt?: string;
  labs?: Lab[];
  passages?: Passage[];
  // An answer sheet exists. It is only sent when the reader asks for it.
  sheet?: boolean;
};
// The first six are typed, "copy" only with the word in sight. The others ask about the word itself and never move its schedule.
export type PracticeMode = "topic" | "copy" | "recall" | "cloze" | "listen" | "pinyin" | "meaning" | WordList;
export type PracticeDetail = {
  session: string;
  mode: PracticeMode;
  // Only "test" says anything about memory.
  phase: "copy" | "test" | "correction";
  hinted: boolean;
  // From the first key to the submission.
  ms: number;
  // Upper and lower case count.
  exact?: boolean;
  // Character mistakes typed during an English practice step, e.g. "e>i".
  wrongKeys?: string[];
  // On the first answer of a session: enough to rebuild its queue anywhere.
  // `cards` names one card per topic in the list. Older sessions had one card per lesson.
  start?: { topics: string[]; cards?: string[]; copy: boolean };
};
export type Submission = {
  id: string;
  topicId: string;
  digest: string;
  kind: "complete" | "quiz" | "typing" | "recall" | "practice" | "passage" | "lab";
  response?: string;
  // Which card or question of the lesson. Older answers left it out: the lesson had one.
  cardId?: string;
  questionId?: string;
  // Only for a deck of the owner: the version that was open.
  deckVersion?: number;
  // Only for recall: the earlier self-assessment this one corrects.
  replaces?: string;
  // Set when the answer was first written on a trusted machine, maybe hours before sending.
  occurredAt?: string;
  practice?: PracticeDetail;
  passage?: PassageDetail;
  lab?: { id: string; checks: boolean[]; note?: string };
};
export type Receipt = Submission & {
  title: string;
  track: Track;
  version: number;
  at: string;
  revision: string;
  correct?: boolean;
  // Percent of a copied sentence that matched.
  accuracy?: number;
  explanation?: string;
  answer?: string;
  // Of a question, to practise mistakes of one kind later.
  skill?: QuestionKind;
  // The answer itself named its card or question. Otherwise the server filled it in.
  named?: boolean;
  receivedAt?: string;
  // Only on this machine: not confirmed by the server yet.
  pending?: boolean;
};
export type Dashboard = {
  demo: boolean;
  owner: string;
  digest: string;
  timezone: string;
  today: string;
  items: Summary[];
  events: Receipt[];
  exams: { key: string; version: number; at: string; value: Blueprint }[];
  runs: RunSummary[];
  paths: Path[];
  plan: Revision | null;
  // The owner's own words. They are cards without a lesson.
  words: { item: Summary; card: Card }[];
  rules: Rules;
  rulesVersion: number;
  settings: Settings;
  settingsVersion: number;
  game: Game & { version: number };
  // When the last complete copy was made.
  lastBackup?: string;
  // Not measured in the demo, which stays on this machine.
  usage?: Usage;
};

// Everything that can be a card: lessons and own words.
export const cardItems = (data: Pick<Dashboard, "items" | "words">) => [
  ...data.items,
  ...data.words.map((w) => w.item),
];

export const cardIdsOf = (item: Pick<Summary, "cardId" | "cardIds">) =>
  item.cardIds ?? (item.cardId ? [item.cardId] : []);
export const cardsOf = (lesson: Pick<Lesson, "card" | "cards">) =>
  lesson.cards ?? (lesson.card ? [lesson.card] : []);
export const questionsOf = (lesson: Pick<Lesson, "question" | "questions">) =>
  lesson.questions ?? (lesson.question ? [lesson.question] : []);
export const questionCountOf = (item: Summary) =>
  item.questionCount ?? (item.quiz ? 1 : 0);
export function questionsIn(item: Summary, kind: QuestionKind): number {
  if (kind === "fill") return item.fills ?? 0;
  if (kind !== "reading") return item.skills?.[kind] ?? 0;
  return questionCountOf(item) - (["fill", "grammar", "error", "listening"] as const).reduce((n, k) => n + questionsIn(item, k), 0);
}

export function completedTopics(items: Summary[], events: Receipt[]) {
  const current = new Map(items.map((item) => [item.id, item.revision]));
  return new Set(
    events
      .filter(
        (e) =>
          e.kind === "complete" &&
          current.has(e.topicId) &&
          current.get(e.topicId) === e.revision,
      )
      .map((e) => e.topicId),
  );
}

export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .trim();
}

export function termPattern(term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(" + escaped + ")", "gi");
}

export function normalizeTyping(s: string, exact = false) {
  const text = s
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[‐-―]/g, "-");
  return exact ? text : text.toLowerCase();
}

// Compares values that went through JSONB, which does not keep the order of keys.
export function sameJson(a: unknown, b: unknown) {
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
}
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, sorted(v)]),
    );
  return value;
}

// The same seed gives the same order on every machine.
export function shuffle<T>(list: T[], seed: string) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  const out = [...list];
  for (let i = out.length - 1; i > 0; --i) {
    state = Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9;
    const j = (state >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** Where a lesson belongs, as shown next to its title. */
export const placeOf = (i: Summary) =>
  i.track === "Kiến thức" ? i.level : `${i.track} ${i.level}` + (i.deckVersion ? "" : " · Bài " + String(i.number).padStart(2, "0"));

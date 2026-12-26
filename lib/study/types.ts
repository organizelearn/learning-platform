import type { Blueprint, RunSummary } from "./exam";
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
  prerequisites?: string[];
  tags?: string[];
  difficulty?: "beginner" | "intermediate" | "advanced";
  color?: string;
  draft?: boolean;
  labs?: { id: string; title: string; minutes: number }[];
  // Sentences that can be typed or translated.
  lines?: number;
  personal?: boolean;
};
export type Lab = {
  id: string;
  version: number;
  title: string;
  minutes: number;
  steps: string[];
  checks: string[];
};
export type Lesson = {
  item: Summary;
  reading: string;
  academic?: string;
  general?: string;
  card?: {
    id: string;
    version: number;
    term: string;
    meaning: string;
    pronunciation: string;
    context: string;
  };
  question?: { id: string; prompt: string; choices: string[]; version: number };
  source?: string;
  reviewedAt?: string;
  labs?: Lab[];
  passages?: Passage[];
  // An answer sheet exists. It is only sent when the reader asks for it.
  sheet?: boolean;
};
export type PracticeMode = "recall" | "cloze" | "listen" | "pinyin";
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
  // On the first answer of a session: enough to rebuild its queue anywhere.
  start?: { topics: string[]; copy: boolean };
};
export type Submission = {
  id: string;
  topicId: string;
  digest: string;
  kind: "complete" | "quiz" | "typing" | "recall" | "practice" | "passage" | "lab";
  response?: string;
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
  cardId?: string;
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
  words: { item: Summary; card: NonNullable<Lesson["card"]> }[];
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

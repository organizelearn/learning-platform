import basicData from "./data/basic.json";
import cefrLevelsData from "./data/cefr-levels.json";
import idiomsData from "./data/packs/idioms.json";
import ieltsData from "./data/packs/ielts.json";
import toeicData from "./data/packs/toeic.json";
import textDailyData from "./data/texts/daily.json";
import textIeltsData from "./data/texts/ielts.json";
import textToeicData from "./data/texts/toeic.json";
import passageBasicData from "./data/texts/passages-basic.json";
import passageAdvancedData from "./data/texts/passages-advanced.json";
import type { Catalog, Entry } from "./logic";
import type { Passage } from "./passage";
import { skillsOf, type Card, type Question, type Track } from "./types";

export const PACK_IDS = [
  "basic",
  "toeic",
  "ielts",
  "idioms",
  "texts-daily",
  "texts-toeic",
  "texts-ielts",
  "texts-passages",
] as const;
export type PackId = (typeof PACK_IDS)[number];

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const CEFR_LEVELS: readonly Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type PackInfo = {
  id: PackId;
  name: string;
  emoji: string;
  description: string;
  kind: "vocab" | "texts";
  track: Track;
  topics: number;
  items: number;
  unit: string;
  highlights: string;
};

type RawBasicWord = {
  word: string;
  ipa?: string;
  pos?: string;
  meaningVi: string;
  emoji?: string;
  example?: string;
  exampleVi?: string;
  definition?: string;
};
type RawBasicTopic = {
  id: string;
  name: string;
  nameEn?: string;
  emoji?: string;
  description?: string;
  words: RawBasicWord[];
};
type RawPackWord = {
  word: string;
  meaningVi: string;
  ipa?: string;
  pos?: string;
  cefr?: string;
  example?: string;
  exampleVi?: string;
  definition?: string;
  synonyms?: string[];
  collocations?: string[];
  family?: string[];
  tags?: string[];
};
type RawPackTopic = {
  id: string;
  name: string;
  nameEn?: string;
  emoji?: string;
  words: RawPackWord[];
};
type RawPackFile = {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  exam: "toeic" | "ielts" | "general";
  topics: RawPackTopic[];
};
type RawSentenceItem = {
  id: string;
  cefr?: string;
  en: string;
  vi?: string;
};
type RawPassageQuestion = {
  q: string;
  options: string[];
  answer: number;
  explainVi?: string;
};
type RawPassageItem = {
  id: string;
  title: string;
  cefr?: string;
  s: [string, string?][];
  questions?: RawPassageQuestion[];
};
type RawTextSet<T> = {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  tags?: string[];
  items: T[];
};

const BASIC = basicData as unknown as RawBasicTopic[];
const TOEIC = toeicData as unknown as RawPackFile;
const IELTS = ieltsData as unknown as RawPackFile;
const IDIOMS = idiomsData as unknown as RawPackFile;
const TEXT_DAILY = textDailyData as unknown as RawTextSet<RawSentenceItem>;
const TEXT_TOEIC = textToeicData as unknown as RawTextSet<RawSentenceItem>;
const TEXT_IELTS = textIeltsData as unknown as RawTextSet<RawSentenceItem>;
const PASSAGE_BASIC = passageBasicData as unknown as RawTextSet<RawPassageItem>;
const PASSAGE_ADV = passageAdvancedData as unknown as RawTextSet<RawPassageItem>;
const CEFR_MAP = cefrLevelsData as Record<string, Cefr>;

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "item";

export const packTopic = (packId: PackId, topicSlug: string) =>
  `topic-pack-${packId}-${slug(topicSlug)}`.slice(0, 80);
export const isPackTopic = (topicId: string) => topicId.startsWith("topic-pack-");

// Strip trailing "(n)" / "(adj)" annotations from LearnAndType family strings for clean quiz/typing answers.
const cleanFamily = (list?: string[]) =>
  list
    ?.map((s) => s.replace(/\s*\([^)]*\)\s*$/, "").trim())
    .filter((v, i, arr) => v.length > 0 && arr.indexOf(v) === i);

function vocabReading(title: string, desc: string | undefined, cards: Card[]) {
  const rows = cards.map(
    (c) =>
      `| **${c.term}** ${c.pronunciation ? `\`${c.pronunciation}\`` : ""} | ${c.meaning}${c.cefr ? ` (${c.cefr})` : ""} | ${c.context || "—"} |`,
  );
  return [
    desc ? `${desc}\n` : "",
    `Chủ đề gồm **${cards.length} từ vựng**. Bạn có thể đọc nhanh bảng dưới đây rồi chuyển sang luyện gõ, lật thẻ hoặc luyện theo kỹ năng.\n`,
    "| Từ vựng | Nghĩa tiếng Việt | Câu ví dụ |",
    "| --- | --- | --- |",
    ...rows,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildVocabEntries(
  packId: PackId,
  track: Track,
  levelLabel: string,
  topics: { id: string; name: string; emoji?: string; description?: string; words: (RawBasicWord & Partial<RawPackWord>)[] }[],
): Entry[] {
  return topics.map((t, topicIdx) => {
    const tSlug = slug(t.id);
    const topicId = packTopic(packId, tSlug);
    const cards: Card[] = t.words.map((w, idx) => {
      const wSlug = slug(w.word).slice(0, 28);
      const id = `pk-${packId}-${tSlug.slice(0, 18)}-${idx + 1}-${wSlug}`
        .replace(/-+/g, "-")
        .slice(0, 78);
      const family = cleanFamily(w.family);
      const cefr = (w.cefr as Cefr | undefined) ?? lookupCefr(w.word);
      return {
        id,
        version: 1,
        term: w.word,
        meaning: w.meaningVi,
        pronunciation: w.ipa ?? "",
        context: w.example ?? w.word,
        ...(w.exampleVi ? { contextVi: w.exampleVi } : {}),
        ...(w.pos ? { partOfSpeech: w.pos } : {}),
        ...(w.emoji ? { emoji: w.emoji } : {}),
        ...(cefr ? { cefr } : {}),
        ...(family?.length ? { wordFamily: family } : {}),
        ...(w.synonyms?.length ? { synonyms: w.synonyms } : {}),
        ...(w.collocations?.length ? { collocations: w.collocations } : {}),
      };
    });
    const lines = t.words
      .filter((w) => w.example && w.example.trim())
      .map((w) => ({ text: w.example!.trim(), ...(w.exampleVi ? { vi: w.exampleVi.trim() } : {}) }));
    const passages: Passage[] = lines.length ? [{ branch: "lesson", lines }] : [];
    const reading = vocabReading(t.name, t.description, cards);
    const tags = [...new Set(["goi-co-san", packId, tSlug])].slice(0, 10);
    return {
      lesson: {
        item: {
          id: topicId,
          title: t.emoji ? `${t.emoji} ${t.name}` : t.name,
          track,
          level: levelLabel,
          number: topicIdx + 1,
          keyword: cards[0]?.term ?? t.name,
          minutes: Math.max(5, Math.min(30, Math.round(cards.length * 0.6))),
          version: 1,
          revision: `pack-${packId}-${tSlug}-v1`,
          quiz: false,
          packId,
          ...(t.emoji ? { emoji: t.emoji } : {}),
          ...(cards.length ? { cardId: cards[0].id } : {}),
          ...(cards.length > 1 ? { cardIds: cards.map((c) => c.id), terms: cards.map((c) => c.term) } : {}),
          ...skillsOf(cards, []),
          ...(lines.length ? { lines: lines.length } : {}),
          tags,
        },
        reading,
        source: "self",
        ...(passages.length ? { passages } : {}),
        ...(cards.length ? { card: cards[0] } : {}),
        ...(cards.length > 1 ? { cards } : {}),
      },
    };
  });
}

function buildSentenceSetEntries(
  packId: PackId,
  track: Track,
  levelLabel: string,
  set: RawTextSet<RawSentenceItem>,
): Entry[] {
  const CHUNK = 20;
  const entries: Entry[] = [];
  for (let start = 0; start < set.items.length; start += CHUNK) {
    const part = Math.floor(start / CHUNK) + 1;
    const slice = set.items.slice(start, start + CHUNK);
    const topicSlug = `${set.id}-p${part}`;
    const topicId = packTopic(packId, topicSlug);
    const cefrs = [...new Set(slice.map((s) => s.cefr).filter(Boolean))];
    const cefrLabel = cefrs.length ? ` (${cefrs[0]}${cefrs.length > 1 ? `–${cefrs.at(-1)}` : ""})` : "";
    const lines = slice.map((s) => ({ text: s.en, ...(s.vi ? { vi: s.vi } : {}) }));
    const reading = [
      set.description ? `${set.description}\n` : "",
      ...slice.map((s, i) => `${i + 1}. **${s.en}**${s.vi ? ` — ${s.vi}` : ""}`),
    ]
      .filter(Boolean)
      .join("\n");
    entries.push({
      lesson: {
        item: {
          id: topicId,
          title: `${set.emoji ?? "💬"} ${set.name} · Phần ${part}${cefrLabel}`,
          track,
          level: levelLabel,
          number: part,
          keyword: slice[0]?.en.slice(0, 40) ?? set.name,
          minutes: 10,
          version: 1,
          revision: `pack-${packId}-${topicSlug}-v1`,
          quiz: false,
          packId,
          ...(set.emoji ? { emoji: set.emoji } : {}),
          lines: lines.length,
          tags: ["goi-co-san", packId, set.id],
        },
        reading,
        source: "self",
        passages: [{ branch: "lesson", lines }],
      },
    });
  }
  return entries;
}

function buildPassageSetEntries(
  packId: PackId,
  set: RawTextSet<RawPassageItem>,
  levelLabel: string,
  offset: number,
): Entry[] {
  return set.items.map((item, idx) => {
    const topicSlug = `${set.id}-${slug(item.id)}`;
    const topicId = packTopic(packId, topicSlug);
    const lines = item.s.map(([en, vi]) => ({ text: en, ...(vi ? { vi } : {}) }));
    const questions: Question[] = (item.questions ?? []).map((q, qi) => ({
      id: `pq-${slug(set.id)}-${slug(item.id)}-${qi + 1}`.slice(0, 78),
      version: 1,
      prompt: q.q,
      choices: q.options,
      skill: "reading",
    }));
    const keys = Object.fromEntries(
      (item.questions ?? []).map((q, qi) => [
        questions[qi].id,
        {
          answer: q.options[q.answer] ?? q.options[0] ?? "",
          explanation: q.explainVi ?? "",
        },
      ]),
    );
    const reading = [
      item.s.map(([en]) => en).join(" "),
      "",
      "### Bản dịch từng câu",
      ...item.s.map(([en, vi], i) => `${i + 1}. **${en}**${vi ? `\n   _${vi}_` : ""}`),
    ].join("\n");
    return {
      lesson: {
        item: {
          id: topicId,
          title: `${set.emoji ?? "📖"} ${item.title}${item.cefr ? ` (${item.cefr})` : ""}`,
          track: "Tiếng Anh",
          level: levelLabel,
          number: offset + idx + 1,
          keyword: item.title,
          minutes: 10,
          version: 1,
          revision: `pack-${packId}-${topicSlug}-v1`,
          quiz: questions.length > 0,
          packId,
          ...(set.emoji ? { emoji: set.emoji } : {}),
          ...(questions.length > 1 ? { questionCount: questions.length } : {}),
          ...skillsOf([], questions),
          lines: lines.length,
          tags: ["goi-co-san", "doan-van", set.id, ...(item.cefr ? [item.cefr.toLowerCase()] : [])],
        },
        reading,
        source: "self",
        passages: [{ branch: "lesson", lines }],
        ...(questions.length ? { question: questions[0] } : {}),
        ...(questions.length > 1 ? { questions } : {}),
      },
      ...(questions.length ? { key: keys[questions[0].id], keys } : {}),
    };
  });
}

let cache: Map<PackId, Entry[]> | undefined;
let byTopicCache: Map<string, Entry> | undefined;

function allPackEntries(): Map<PackId, Entry[]> {
  if (cache) return cache;
  cache = new Map<PackId, Entry[]>([
    ["basic", buildVocabEntries("basic", "Tiếng Anh", "Cơ bản (LearnAndType)", BASIC)],
    ["toeic", buildVocabEntries("toeic", "TOEIC", "Gói TOEIC cốt lõi", TOEIC.topics)],
    ["ielts", buildVocabEntries("ielts", "IELTS", "Gói IELTS học thuật", IELTS.topics)],
    ["idioms", buildVocabEntries("idioms", "Tiếng Anh", "Thành ngữ & cụm từ", IDIOMS.topics)],
    ["texts-daily", buildSentenceSetEntries("texts-daily", "Tiếng Anh", "Câu giao tiếp", TEXT_DAILY)],
    ["texts-toeic", buildSentenceSetEntries("texts-toeic", "TOEIC", "Câu TOEIC", TEXT_TOEIC)],
    ["texts-ielts", buildSentenceSetEntries("texts-ielts", "IELTS", "Câu IELTS", TEXT_IELTS)],
    [
      "texts-passages",
      [
        ...buildPassageSetEntries("texts-passages", PASSAGE_BASIC, "Đoạn văn cơ bản", 0),
        ...buildPassageSetEntries("texts-passages", PASSAGE_ADV, "Đoạn văn nâng cao", PASSAGE_BASIC.items.length),
      ],
    ],
  ]);
  byTopicCache = new Map();
  for (const entries of cache.values())
    for (const entry of entries) byTopicCache.set(entry.lesson.item.id, entry);
  return cache;
}

export function packEntries(enabled: readonly PackId[] = []): Entry[] {
  if (!enabled.length) return [];
  const map = allPackEntries();
  const out: Entry[] = [];
  for (const id of new Set(enabled)) {
    const list = map.get(id);
    if (list) out.push(...list);
  }
  return out;
}

export function packCatalogFor(topicId: string, digest: string): Catalog | undefined {
  allPackEntries();
  const entry = byTopicCache?.get(topicId);
  return entry ? { digest, entries: [entry] } : undefined;
}

const wordCount = (topics: { words: unknown[] }[]) => topics.reduce((n, t) => n + t.words.length, 0);

export const PACK_INFOS: readonly PackInfo[] = [
  {
    id: "basic",
    name: "Từ vựng cơ bản",
    emoji: "📚",
    description: "18 chủ đề nền tảng (Động vật, Thức ăn, Gia đình, Công nghệ, Thói quen…) kèm emoji, IPA và ví dụ dịch.",
    kind: "vocab",
    track: "Tiếng Anh",
    topics: BASIC.length,
    items: wordCount(BASIC),
    unit: "từ",
    highlights: "A1–B1 · Có emoji & ví dụ",
  },
  {
    id: "toeic",
    name: TOEIC.name,
    emoji: TOEIC.emoji ?? "💼",
    description: TOEIC.description ?? "",
    kind: "vocab",
    track: "TOEIC",
    topics: TOEIC.topics.length,
    items: wordCount(TOEIC.topics),
    unit: "từ",
    highlights: "Mở khóa Từ cùng họ, Đồng nghĩa, Cụm từ",
  },
  {
    id: "ielts",
    name: IELTS.name,
    emoji: IELTS.emoji ?? "🎓",
    description: IELTS.description ?? "",
    kind: "vocab",
    track: "IELTS",
    topics: IELTS.topics.length,
    items: wordCount(IELTS.topics),
    unit: "từ",
    highlights: "Mở khóa Từ cùng họ, Đồng nghĩa, Cụm từ",
  },
  {
    id: "idioms",
    name: IDIOMS.name,
    emoji: IDIOMS.emoji ?? "💡",
    description: IDIOMS.description ?? "",
    kind: "vocab",
    track: "Tiếng Anh",
    topics: IDIOMS.topics.length,
    items: wordCount(IDIOMS.topics),
    unit: "cụm từ",
    highlights: "Thành ngữ, Phrasal verbs, Giao tiếp",
  },
  {
    id: "texts-daily",
    name: TEXT_DAILY.name,
    emoji: TEXT_DAILY.emoji ?? "💬",
    description: TEXT_DAILY.description ?? "",
    kind: "texts",
    track: "Tiếng Anh",
    topics: Math.ceil(TEXT_DAILY.items.length / 20),
    items: TEXT_DAILY.items.length,
    unit: "câu",
    highlights: "Nghe chép, dịch xuôi/ngược, xếp câu",
  },
  {
    id: "texts-toeic",
    name: TEXT_TOEIC.name,
    emoji: TEXT_TOEIC.emoji ?? "💼",
    description: TEXT_TOEIC.description ?? "",
    kind: "texts",
    track: "TOEIC",
    topics: Math.ceil(TEXT_TOEIC.items.length / 20),
    items: TEXT_TOEIC.items.length,
    unit: "câu",
    highlights: "Câu công sở song ngữ Anh–Việt",
  },
  {
    id: "texts-ielts",
    name: TEXT_IELTS.name,
    emoji: TEXT_IELTS.emoji ?? "🎓",
    description: TEXT_IELTS.description ?? "",
    kind: "texts",
    track: "IELTS",
    topics: Math.ceil(TEXT_IELTS.items.length / 20),
    items: TEXT_IELTS.items.length,
    unit: "câu",
    highlights: "Câu học thuật & nghị luận",
  },
  {
    id: "texts-passages",
    name: "Đoạn văn đọc hiểu (Cơ bản & Nâng cao)",
    emoji: "📖",
    description: "50 đoạn văn song ngữ A2–C1 kèm bộ câu hỏi đọc hiểu trắc nghiệm và giải thích tiếng Việt.",
    kind: "texts",
    track: "Tiếng Anh",
    topics: PASSAGE_BASIC.items.length + PASSAGE_ADV.items.length,
    items: PASSAGE_BASIC.items.length + PASSAGE_ADV.items.length,
    unit: "đoạn văn",
    highlights: "Có câu hỏi đọc hiểu & bản dịch từng câu",
  },
];

/* ---------------------- Offline lookup helpers (for Nhóm 2 & Nhóm 5) ---------------------- */

export type BuiltinLookup = {
  word: string;
  meaningVi: string;
  ipa: string;
  partOfSpeech: string;
  emoji: string;
  example: string;
  exampleVi: string;
  topicId: string;
  topicName: string;
  definition?: string;
};

export type ExamLookup = {
  word: string;
  meaningVi: string;
  ipa: string;
  pos: string;
  cefr?: Cefr;
  example: string;
  exampleVi: string;
  definition?: string;
  synonyms?: string[];
  collocations?: string[];
  family?: string[];
  exams: ("toeic" | "ielts" | "idioms")[];
  topics: { id: string; name: string; emoji: string; exam: "toeic" | "ielts" | "idioms" }[];
};

let builtinIdx: Map<string, BuiltinLookup> | undefined;
let examIdx: Map<string, ExamLookup> | undefined;

export function lookupCefr(word: string): Cefr | undefined {
  const key = word.trim().toLowerCase();
  return CEFR_MAP[key];
}

export function lookupBuiltInWord(word: string): BuiltinLookup | undefined {
  if (!builtinIdx) {
    builtinIdx = new Map();
    for (const t of BASIC) {
      for (const w of t.words) {
        const key = w.word.toLowerCase();
        if (!builtinIdx.has(key)) {
          builtinIdx.set(key, {
            word: w.word,
            meaningVi: w.meaningVi,
            ipa: w.ipa ?? "",
            partOfSpeech: w.pos ?? "",
            emoji: w.emoji ?? "",
            example: w.example ?? "",
            exampleVi: w.exampleVi ?? "",
            topicId: t.id,
            topicName: t.name,
            definition: w.definition,
          });
        }
      }
    }
  }
  return builtinIdx.get(word.trim().toLowerCase());
}

export function lookupExamWord(word: string): ExamLookup | undefined {
  if (!examIdx) {
    examIdx = new Map();
    const sources: ["toeic" | "ielts" | "idioms", RawPackFile][] = [
      ["toeic", TOEIC],
      ["ielts", IELTS],
      ["idioms", IDIOMS],
    ];
    for (const [exam, pack] of sources) {
      for (const topic of pack.topics) {
        for (const w of topic.words) {
          const key = w.word.toLowerCase();
          const cur = examIdx.get(key);
          const topicMeta = { id: topic.id, name: topic.name, emoji: topic.emoji ?? "🎯", exam };
          if (!cur) {
            examIdx.set(key, {
              word: w.word,
              meaningVi: w.meaningVi,
              ipa: w.ipa ?? "",
              pos: w.pos ?? "",
              cefr: (w.cefr as Cefr | undefined) ?? lookupCefr(w.word),
              example: w.example ?? "",
              exampleVi: w.exampleVi ?? "",
              definition: w.definition,
              synonyms: w.synonyms,
              collocations: w.collocations,
              family: w.family,
              exams: [exam],
              topics: [topicMeta],
            });
          } else {
            if (!cur.exams.includes(exam)) cur.exams.push(exam);
            if (!cur.topics.some((x) => x.id === topicMeta.id && x.exam === exam))
              cur.topics.push(topicMeta);
            if (!cur.cefr && w.cefr) cur.cefr = w.cefr as Cefr;
          }
        }
      }
    }
  }
  return examIdx.get(word.trim().toLowerCase());
}

import type { Branch } from "./passage";
import type { Srs } from "./srs";
import { fold, normalizeTyping, skillsOf, termPattern, wordLists, type Lesson, type Summary, type WordList } from "./types";

export type Word = {
  lang: "en" | "zh";
  term: string;
  meaning: string;
  pronunciation?: string;
  context?: string;
  contextVi?: string;
  partOfSpeech?: string;
  group?: string;
  emoji?: string;
  imageUrl?: string;
  cefr?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  tags?: string[];
  // The same lists and gap as on a card of a lesson. Each one opens its own exercise.
  wordFamily?: string[];
  synonyms?: string[];
  collocations?: string[];
  cloze?: string;
  archived?: boolean;
  // Where an imported word came from, with its old review state untouched.
  legacy?: {
    profile: string;
    oldId: string;
    exportedAt: string;
    review?: Srs;
    extra?: Record<string, unknown>;
  };
};
export type Link = { id: string; branch?: Branch; index?: number; text?: string };
export type Note = {
  title: string;
  body: string;
  tags: string[];
  pinned: boolean;
  links: Link[];
  archived?: boolean;
  legacy?: { profile: string; oldId: string; createdAt: string; updatedAt: string };
};
export type Saved<T> = { key: string; version: number; at: string; value: T };

export const wordTopic = (key: string) => "topic-word-" + key;
export const wordCard = (key: string) => "word-" + key;
export const isWordTopic = (topicId: string) => topicId.startsWith("topic-word-");

/** Only the lists that say something. */
const listsOf = (w: Word) => Object.fromEntries(wordLists.flatMap((k) => (w[k]?.length ? [[k, w[k]]] : []))) as Partial<Record<WordList, string[]>>;
export const LIST_LIMIT = 12;
/** "decision; decisive" as typed into one field, or a cell of a table. */
export const listFrom = (text: string) =>
  [...new Set(text.split(/[;,，；、\n]/).map((s) => s.trim().slice(0, 120)).filter(Boolean))].slice(0, LIST_LIMIT);

export function wordCardOf({ key, version, value: w }: Saved<Word>): {
  item: Summary;
  card: NonNullable<Lesson["card"]>;
} {
  return {
    item: {
      id: wordTopic(key),
      title: w.term,
      track: w.lang === "zh" ? "Tiếng Trung" : "Tiếng Anh",
      level: w.group || "Từ của tôi",
      number: 0,
      keyword: w.term,
      minutes: 5,
      version,
      quiz: false,
      revision: `word-${key}-${version}`,
      cardId: wordCard(key),
      personal: true,
      ...skillsOf([w], []),
      ...(w.tags?.length ? { tags: w.tags } : {}),
    },
    card: {
      id: wordCard(key),
      version,
      term: w.term,
      meaning: w.meaning,
      pronunciation: w.pronunciation ?? "",
      context: w.context ?? "",
      ...(w.contextVi ? { contextVi: w.contextVi } : {}),
      ...(w.partOfSpeech ? { partOfSpeech: w.partOfSpeech } : {}),
      ...(w.emoji ? { emoji: w.emoji } : {}),
      ...(w.imageUrl ? { imageUrl: w.imageUrl } : {}),
      ...(w.cefr ? { cefr: w.cefr } : {}),
      ...listsOf(w),
      ...(w.cloze ? { cloze: w.cloze } : {}),
    },
  };
}

// One spelling can have several meanings. Each meaning is its own card.
export const senseKey = (w: Pick<Word, "lang" | "term" | "meaning">) =>
  [w.lang, w.term, w.meaning].map((s) => normalizeTyping(s)).join("\n");
const termKey = (w: Pick<Word, "lang" | "term">) =>
  w.lang + "\n" + normalizeTyping(w.term);

// Accepted column names, compared without accents and case.
const columns = new Map<string, keyof Word>();
for (const [field, names] of Object.entries({
  term: "word,term,từ,từ vựng,tiếng anh,tiếng trung,chữ hán,english,simplified",
  meaning: "meaning,meaningVi,nghĩa,nghĩa tiếng việt,tiếng việt",
  pronunciation: "ipa,pinyin,phiên âm,pronunciation",
  context: "example,context,sentence,câu,ví dụ,câu ví dụ",
  contextVi: "exampleVi,translation,dịch câu,bản dịch",
  partOfSpeech: "pos,partOfSpeech,loại từ",
  group: "group,topic,nhóm,chủ đề",
  tags: "tags,nhãn",
  wordFamily: "family,wordFamily,họ từ,từ cùng họ",
  synonyms: "synonyms,đồng nghĩa,từ đồng nghĩa",
  collocations: "collocations,cụm từ",
  cloze: "cloze,câu điền,câu điền khuyết",
}))
  for (const name of names.split(",")) columns.set(fold(name), field as keyof Word);

function splitRows(text: string, separator: string) {
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [],
    cell = "",
    quoted = false,
    line = 1,
    start = 1;
  const end = () => {
    cells.push(cell.trim());
    if (cells.some(Boolean)) rows.push({ line: start, cells });
    cells = [];
    cell = "";
  };
  for (let i = 0; i < text.length; ++i) {
    const c = text[i];
    if (c === "\n") ++line;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (text.startsWith(separator, i)) {
      cells.push(cell.trim());
      cell = "";
      i += separator.length - 1;
    } else if (c === "\n") {
      end();
      start = line;
    } else cell += c;
  }
  end();
  return rows;
}
const separators = ["\t", ";", "|", " – ", " — ", " - ", ",", " = ", ": "];

export type Row = {
  line: number;
  value: Word;
  // new-sense: the spelling exists with another meaning, so the owner decides.
  status: "new" | "new-sense" | "duplicate" | "no-meaning" | "wrong-lang";
  existing?: string[];
};
export const rowNames: Record<Row["status"], string> = {
  new: "Từ mới",
  "new-sense": "Nghĩa khác của từ đã có",
  duplicate: "Trùng, sẽ bỏ qua",
  "no-meaning": "Thiếu nghĩa",
  "wrong-lang": "Khác ngôn ngữ đã chọn",
};

// Reads a pasted list or CSV. Nothing is guessed: a row without a meaning asks for one.
export function parseWords(
  input: string,
  lang: Word["lang"],
  known: Pick<Word, "lang" | "term" | "meaning">[],
  group = "",
): Row[] {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").normalize("NFC");
  const lines = text.split("\n").filter((l) => l.trim());
  // The separator that splits the most lines wins, earlier ones first on a tie.
  let separator = ",",
    best = 0;
  for (const s of separators) {
    const n = lines.filter((l) => l.includes(s)).length;
    if (n > best) [separator, best] = [s, n];
  }
  const rows = splitRows(text, separator);
  const head = rows[0]?.cells.map((c) => columns.get(fold(c)));
  const hasHead = !!head?.includes("term") && head.includes("meaning");
  const order = hasHead
    ? head
    : (["term", "meaning", "pronunciation", "context", "contextVi"] as const);
  const senses = new Map<string, string>();
  const terms = new Map<string, string[]>();
  const add = (w: Pick<Word, "lang" | "term" | "meaning">) => {
    senses.set(senseKey(w), w.meaning);
    terms.set(termKey(w), [...(terms.get(termKey(w)) ?? []), w.meaning]);
  };
  known.forEach(add);
  return (hasHead ? rows.slice(1) : rows).map(({ line, cells }) => {
    const value: Word = { lang, term: "", meaning: "" };
    if (group) value.group = group;
    cells.forEach((cell, i) => {
      const field = order[i];
      if (!field || !cell) return;
      if (field === "tags") value.tags = cell.split(/[;,]/).map((t) => t.trim()).filter(Boolean);
      else if (field === "wordFamily" || field === "synonyms" || field === "collocations") value[field] = listFrom(cell);
      // A sentence without a gap would be refused, so it is left out here.
      else if (field === "cloze") { if (/_{3,}/.test(cell)) value.cloze = cell; }
      else (value as Record<string, unknown>)[field] = cell;
    });
    return { line, value, ...judge(value) };
  });
  function judge(value: Word): Pick<Row, "status" | "existing"> {
    const han = /\p{Script=Han}/u.test(value.term);
    if (!value.term || han !== (value.lang === "zh")) return { status: "wrong-lang" };
    if (!value.meaning) return { status: "no-meaning" };
    if (senses.has(senseKey(value))) return { status: "duplicate" };
    const existing = terms.get(termKey(value));
    add(value);
    return existing ? { status: "new-sense", existing: [...existing] } : { status: "new" };
  }
}

/* Notes */

export type Mention = { raw: string; targets: { id: string; title: string }[] };
// [[từ]], [[note:Tiêu đề]] and [[id:…]]. Several matches are reported, never picked.
export function mentions(
  body: string,
  words: { key: string; term: string; meaning: string }[],
  notes: { key: string; title: string }[],
): Mention[] {
  const seen = new Set<string>();
  const out: Mention[] = [];
  for (const [, inner] of body.matchAll(/\[\[([^\[\]\n]{1,200})\]\]/g)) {
    const raw = inner.split("|")[0].trim();
    if (seen.has(raw)) continue;
    seen.add(raw);
    const note = /^note:\s*(.+)$/i.exec(raw);
    const id = /^id:\s*(\S+)$/i.exec(raw);
    const same = (a: string, b: string) => normalizeTyping(a) === normalizeTyping(b);
    const targets = note
      ? notes
          .filter((n) => same(n.title, note[1]))
          .map((n) => ({ id: "note:" + n.key, title: n.title }))
      : words
          .filter((w) => (id ? wordTopic(w.key) === id[1] : same(w.term, raw)))
          .map((w) => ({ id: wordTopic(w.key), title: `${w.term} · ${w.meaning}` }));
    out.push({ raw, targets });
  }
  return out;
}

/* Markdown drafts. The owner exports them by hand and reviews them in the content repository. */

const quote = (s: string) => JSON.stringify(s);
export function wordMarkdown(w: Word, key: string, today: string) {
  const context = w.context && termPattern(w.term).test(w.context) ? w.context : w.term;
  const id = "vocab-draft-" + key;
  return {
    name: id + ".md",
    text: [
      "---",
      "schemaVersion: 1",
      `id: ${quote(id)}`,
      'kind: "vocabulary"',
      "version: 1",
      `title: ${quote(w.term)}`,
      `lang: "${w.lang}"`,
      'level: "beginner"',
      'tags: ["tu-ca-nhan"]',
      'source: "self"',
      `reviewedAt: "${today}"`,
      'status: "draft"',
      'topicId: "topic-can-gan"',
      `term: ${quote(w.term)}`,
      `meaning: ${quote(w.meaning)}`,
      `context: ${quote(context)}`,
      `x-targetLang: "${w.lang}"`,
      'x-contextSource: "authored"',
      ...(w.pronunciation ? [`x-pronunciation: ${quote(w.pronunciation)}`] : []),
      ...(w.contextVi ? [`x-translation: ${quote(w.contextVi)}`] : []),
      ...wordLists.flatMap((k) => (w[k]?.length ? [`x-${k === "wordFamily" ? "family" : k}: ${JSON.stringify(w[k])}`] : [])),
      ...(w.cloze ? [`x-cloze: ${quote(w.cloze)}`] : []),
      "---",
      "",
      "# " + w.term,
      "",
      w.meaning,
      "",
    ].join("\n"),
  };
}
export const noteMarkdown = (n: Note) =>
  `# ${n.title}\n\n${n.body.trim()}\n${n.tags.length ? "\n" + n.tags.map((t) => "#" + t.replace(/\s+/g, "-")).join(" ") + "\n" : ""}`;

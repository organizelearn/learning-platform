import { sameJson, wordLists, type Skill, type WordList } from "./types";

// A deck that the owner wrote. Used by the server, the web page and the library on Windows,
// so nothing here touches a database, a file or the network.
export type DeckCard = { id: string; version?: number; term: string; meaning: string; pronunciation?: string; context?: string; cloze?: string } & Partial<Record<WordList, string[]>>;
export type DeckQuestion = {
  id: string;
  version?: number;
  type: "choice" | "fill";
  prompt: string;
  // Only for a choice.
  choices?: string[];
  answer: string;
  explanation?: string;
  // Only for a choice: what it trains, and what the machine reads aloud for a listening question.
  skill?: Skill;
  listen?: string;
};
export type Deck = {
  title: string;
  lang: "vi" | "en" | "zh";
  // What to read before practising, in Markdown.
  reading: string;
  tags?: string[];
  cards: DeckCard[];
  questions: DeckQuestion[];
  archived?: boolean;
};
export const DECK_LIMIT = 200;
export const READING_LIMIT = 20_000;
export const GAP = "____";
export const deckTopic = (key: string) => "topic-deck-" + key;
export const isDeckTopic = (topicId: string) => topicId.startsWith("topic-deck-");
export const deckKey = (topicId: string) => topicId.slice("topic-deck-".length);

const same = (a: string, b: string) => a.normalize("NFC").trim() === b.normalize("NFC").trim();
export type Problem = { id?: string; text: string };
/** Everything that stops a deck from being approved. The server asks the same question again. */
export function deckProblems(deck: Deck): Problem[] {
  const out: Problem[] = [];
  const add = (text: string, id?: string) => out.push({ text, ...(id ? { id } : {}) });
  if (!deck.title.trim()) add("Đặt tên cho bộ bài.");
  if (!deck.cards.length && !deck.questions.length) add("Thêm ít nhất một thẻ hoặc một câu hỏi.");
  const ids = [...deck.cards, ...deck.questions].map((p) => p.id);
  if (new Set(ids).size !== ids.length) add("Có thẻ hoặc câu bị trùng mã.");
  deck.cards.forEach((c, i) => {
    if (!c.term.trim() || !c.meaning.trim()) add(`Thẻ ${i + 1} cần đủ mặt trước và mặt sau.`, c.id);
    if (c.cloze?.trim() && !/_{3,}/.test(c.cloze)) add(`Câu điền của thẻ ${i + 1} cần chỗ trống viết bằng ${GAP}.`, c.id);
  });
  deck.questions.forEach((q, i) => {
    const name = `Câu ${i + 1}`;
    if (!q.prompt.trim() || !q.answer.trim()) add(name + " cần câu hỏi và đáp án.", q.id);
    if ((q.type === "choice" && q.skill === "listening") !== !!q.listen?.trim()) add(name + " là câu nghe thì cần lời đọc.", q.id);
    if (q.type === "fill") {
      if (q.prompt.trim() && !/_{3,}/.test(q.prompt)) add(`${name} cần chỗ trống viết bằng ${GAP}.`, q.id);
      return;
    }
    const choices = q.choices ?? [];
    if (choices.length < 2 || choices.length > 6 || choices.some((c) => !c.trim())) add(name + " cần 2 đến 6 lựa chọn, không để trống.", q.id);
    else if (choices.some((c, n) => choices.findIndex((o) => same(o, c)) !== n)) add(name + " có lựa chọn trùng nhau.", q.id);
    else if (q.answer.trim() && !choices.includes(q.answer)) add(name + " cần chọn đáp án đúng.", q.id);
  });
  return out;
}

/* Templates. They only rearrange what the owner selected. */

const newId = (kind: "card" | "ask") => `${kind}-${crypto.randomUUID()}`;
export const blankCard = (): DeckCard => ({ id: newId("card"), term: "", meaning: "" });
export const blankQuestion = (type: DeckQuestion["type"]): DeckQuestion =>
  type === "fill" ? { id: newId("ask"), type, prompt: "", answer: "" } : { id: newId("ask"), type, prompt: "", choices: ["", ""], answer: "" };

/** "FIFO — nhập trước, xuất trước" becomes a card with FIFO on its front. */
export function cardsFrom(snippet: string): DeckCard[] {
  const seen = new Set<string>();
  return snippet.split(/\r?\n/).flatMap((line) => {
    const clean = line.replace(/^\s*(?:[-*•+]|\d+[.)])\s+/, "").replace(/\*\*|__(?=\S)/g, "").trim();
    const match = /^(.{1,120}?)\s*(?:\t+|\s[—–-]\s|—|\s*->\s*|→|\s=\s|:\s)\s*(\S.*)$/.exec(clean);
    if (!match || match[2].length > 500 || seen.has(match[1].toLowerCase())) return [];
    seen.add(match[1].toLowerCase());
    return [{ ...blankCard(), term: match[1].trim(), meaning: match[2].trim() }];
  }).slice(0, DECK_LIMIT);
}
export function draftFrom(snippet: string, title: string): Deck {
  const cards = cardsFrom(snippet);
  return {
    title: title.trim().slice(0, 160),
    lang: "vi",
    reading: snippet.slice(0, READING_LIMIT),
    cards: cards.length ? cards : [{ ...blankCard(), ...(snippet.length <= 500 ? { meaning: snippet.trim() } : {}) }],
    questions: [],
  };
}
/** The word of the card is left out of its sentence, or of a line with its meaning. */
export function fillFrom(card: DeckCard): DeckQuestion {
  const { term, meaning, context } = card;
  const at = context ? context.toLowerCase().indexOf(term.toLowerCase()) : -1;
  return {
    ...blankQuestion("fill"),
    prompt: at < 0 ? `${GAP}: ${meaning}` : context!.slice(0, at) + GAP + context!.slice(at + term.length),
    answer: term,
    explanation: `${term}: ${meaning}`,
  };
}
/** Other meanings of the same deck are the wrong choices, so nothing is invented. */
export function choiceFrom(card: DeckCard, cards: DeckCard[]): DeckQuestion | undefined {
  const others: string[] = [];
  for (const c of cards)
    if (c.id !== card.id && c.meaning.trim() && ![card.meaning, ...others].some((m) => same(m, c.meaning))) others.push(c.meaning);
  if (!others.length || !card.term.trim() || !card.meaning.trim()) return undefined;
  const start = cards.findIndex((c) => c.id === card.id) % others.length;
  const wrong = [...others.slice(Math.max(0, start)), ...others.slice(0, Math.max(0, start))].slice(0, 3);
  const choices = [...wrong];
  choices.splice(Math.max(0, start) % (wrong.length + 1), 0, card.meaning);
  return { ...blankQuestion("choice"), prompt: `“${card.term}” nghĩa là gì?`, choices, answer: card.meaning, explanation: `${card.term}: ${card.meaning}` };
}

/* Two machines changed the same version. */

const bare = <T extends { version?: number }>(part: T | undefined) => part && { ...part, version: undefined };
export const sameDeck = (a: Deck | undefined, b: Deck | undefined) => {
  const plain = (d: Deck | undefined) => d && { ...d, archived: d.archived || undefined, tags: d.tags?.length ? d.tags : undefined, cards: d.cards.map(bare), questions: d.questions.map(bare) };
  return sameJson(plain(a), plain(b));
};
/** Joins both by ID. Where both changed the same part, mine stays and `both` names it. */
export function mergeDecks(base: Deck | undefined, mine: Deck, theirs: Deck): { value: Deck; both: string[] } {
  const both: string[] = [];
  const pick = <T,>(name: string, b: T, m: T, t: T): T => {
    if (sameJson(m, t) || sameJson(b, t)) return m;
    if (base && sameJson(b, m)) return t;
    both.push(name);
    return m;
  };
  const list = <T extends { id: string; version?: number }>(b: T[], m: T[], t: T[], name: (p: T) => string) => {
    const [old, own, other] = [b, m, t].map((l) => new Map(l.map((p) => [p.id, p])));
    const out: T[] = [];
    for (const id of new Set([...own.keys(), ...other.keys()])) {
      const [o, a, c] = [old.get(id), own.get(id), other.get(id)];
      // Gone on one side: stays gone unless the other side still worked on it.
      if (!a || !c) {
        const left = (a ?? c)!;
        if (!o || !sameJson(bare(o), bare(left))) out.push(left);
      } else out.push(pick(name(a), bare(o), bare(a), bare(c)) as T);
    }
    return out.slice(0, DECK_LIMIT);
  };
  const value: Deck = {
    ...mine,
    title: pick("Tên bộ", base?.title, mine.title, theirs.title)!,
    lang: pick("Ngôn ngữ", base?.lang, mine.lang, theirs.lang)!,
    reading: pick("Đoạn đọc", base?.reading, mine.reading, theirs.reading)!,
    cards: list(base?.cards ?? [], mine.cards, theirs.cards, (c) => "Thẻ " + c.term),
    questions: list(base?.questions ?? [], mine.questions, theirs.questions, (q) => "Câu " + q.prompt.slice(0, 60)),
  };
  return { value, both };
}

/* Suggestions of the optional service. */

export const SUGGEST_LIMIT = 4000;
const inPath = /(?:[^\\/\r\n"<>|:*?]+[\\/])*(?:[^\\/\r\n"<>|:*?]*?\.[A-Za-z0-9]{1,5}(?!\w)|[^\\/\s"<>|:*?]*)/.source;
// Addresses first, then network folders, then drives. Folders may have spaces in their names.
const paths = [/file:\/\/\S*/gi, new RegExp(String.raw`\\\\[^\s\\/]+[\\/]` + inPath, "g"), new RegExp(String.raw`\b[A-Za-z]:[\\/]` + inPath, "g")];
/** What may leave this machine: the selected text without any path in it. */
export const forSuggest = (snippet: string) =>
  paths.reduce((text, path) => text.replace(path, "[đường dẫn]"), snippet.normalize("NFC")).trim();
export type Suggestion = { cards: DeckCard[]; questions: DeckQuestion[] };

/* Files for the content repository, standard v1. */

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const line = (s: string, max = 160) => s.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max).trim();
/** One topic with a vocabulary file per card or gap and a quiz file per choice. All of them are drafts. */
export function deckMarkdown(key: string, deck: Deck, today: string): { folder: string; files: { name: string; text: string }[] } {
  const topicId = deckTopic(key);
  const tags = [...new Set(["bo-bai-ca-nhan", ...(deck.tags ?? []).map(slug).filter(Boolean)])].slice(0, 10);
  const file = (id: string, kind: string, title: string, extra: Record<string, unknown>, body: string) => ({
    name: id + ".md",
    text: [
      "---",
      ...Object.entries({
        schemaVersion: 1, id, kind, version: 1, title, lang: deck.lang, level: "beginner", tags,
        source: "self", reviewedAt: today, status: "draft", ...extra,
      }).map(([k, v]) => `${k}: ${JSON.stringify(v)}`),
      "---", "", "# " + title, "", body.trim() || title, "",
    ].join("\n"),
  });
  const word = (id: string, term: string, meaning: string, context: string, more: Record<string, unknown> = {}) => {
    const shown = term.normalize("NFC").trim();
    const sentence = context.normalize("NFC").trim();
    return file(id, "vocabulary", line(shown), {
      topicId, term: shown, meaning: meaning.normalize("NFC").trim(),
      context: sentence.toLowerCase().includes(shown.toLowerCase()) ? sentence : `${shown}: ${meaning.normalize("NFC").trim()}`,
      ...(deck.lang === "vi" ? {} : { "x-targetLang": deck.lang }), ...more,
    }, meaning);
  };
  const title = line(deck.title);
  return {
    folder: slug(deck.title) || "bo-bai",
    files: [
      file(topicId, "topic", title, { prerequisites: [], goalKeys: [], minutes: deckMinutes(deck) }, deck.reading),
      ...deck.cards.map((c) => word(c.id, c.term, c.meaning, c.context ?? "", {
        ...(c.pronunciation?.trim() ? { "x-pronunciation": c.pronunciation.trim() } : {}),
        ...Object.fromEntries(wordLists.flatMap((k) => (c[k]?.length ? [["x-" + (k === "wordFamily" ? "family" : k), c[k]]] : []))),
        ...(c.cloze?.trim() ? { "x-cloze": c.cloze.trim() } : {}),
      })),
      ...deck.questions.map((q) =>
        q.type === "fill"
          ? word(q.id, q.answer, q.explanation?.trim() || q.prompt, q.prompt.replace(/_{3,}/, () => q.answer))
          : file(q.id, "quiz", line(q.prompt), {
              topicId, prompt: q.prompt.trim(), choices: q.choices!.map((c) => c.trim()), answer: q.answer.trim(),
              explanation: q.explanation?.trim() || `Đáp án đúng là ${q.answer.trim()}`,
              ...(q.skill ? { "x-skill": q.skill } : {}), ...(q.listen?.trim() ? { "x-listen": q.listen.trim() } : {}),
            }, "Chọn một phương án."),
      ),
    ],
  };
}
export const deckMinutes = (deck: Deck) =>
  Math.min(240, Math.max(5, Math.ceil(deck.reading.length / 1000) + Math.ceil((deck.cards.length + deck.questions.length) / 2)));

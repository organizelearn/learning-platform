import type { Deck } from "./deck";
import type { Saved, Word } from "./words";

// A text file that Anki reads by itself (File > Import). The first field is an ID that stays the same,
// so a second import updates the notes instead of adding them again.
export type AnkiNote = { id: string; front: string; back: string[]; tags?: string[] };

const html = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replace(/\t/g, " ").trim().replace(/\r\n?|\n/g, "<br>");
// A space ends a tag, and :: would put it under another one.
const tag = (s: string) => s.trim().replace(/\s+/g, "_").replace(/:{2,}/g, ":").replaceAll('"', "");

export function ankiTsv(deck: string, notes: AnkiNote[]): string {
  return [
    "#separator:tab",
    "#html:true",
    "#guid column:1",
    "#tags column:4",
    "#deck:" + deck.replace(/\s+/g, " ").trim(),
    ...notes.map(({ id, front, back, tags = [] }) =>
      [html(id), html(front), back.filter((s) => s.trim()).map(html).join("<br>"), tags.map(tag).filter(Boolean).join(" ")].join("\t")),
    "",
  ].join("\n");
}

const lists = (c: Pick<Word, "wordFamily" | "synonyms" | "collocations">) => [
  c.wordFamily?.length ? "Họ từ: " + c.wordFamily.join(", ") : "",
  c.synonyms?.length ? "Đồng nghĩa: " + c.synonyms.join(", ") : "",
  c.collocations?.length ? "Cụm từ: " + c.collocations.join(", ") : "",
];
export const wordNotes = (words: Pick<Saved<Word>, "key" | "value">[]): AnkiNote[] =>
  words.map(({ key, value: w }) => ({
    id: "studyhub-word-" + key,
    front: w.term,
    back: [w.meaning, w.pronunciation ?? "", w.context ?? "", w.contextVi ?? "", ...lists(w)],
    tags: [...(w.group ? [w.group] : []), ...(w.cefr ? [w.cefr] : []), ...(w.tags ?? [])],
  }));
/** Cards and questions. A listening question is left out: without its sound there is nothing to answer. */
export const deckNotes = (deck: Deck): AnkiNote[] => [
  ...deck.cards.map((c) => ({
    id: "studyhub-" + c.id,
    front: c.term,
    back: [c.meaning, c.pronunciation ?? "", c.context ?? "", ...lists(c)],
    tags: deck.tags,
  })),
  ...deck.questions.filter((q) => !q.listen).map((q) => ({
    id: "studyhub-" + q.id,
    front: [q.prompt, ...(q.choices ?? []).map((c, i) => String.fromCharCode(65 + i) + ". " + c)].join("\n"),
    back: [q.answer, q.explanation ?? ""],
    tags: deck.tags,
  })),
];

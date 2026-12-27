/** What selected text brings along into a new word or note. */
export type Seed = { term?: string; meaning?: string; pronunciation?: string; context?: string; quote?: string };

export const TERM_LIMIT = 120;
/** Short enough to be a word or a phrase, and not a whole passage. */
export const isTerm = (text: string) => text.length <= TERM_LIMIT && text.split(/\s+/).length <= 8;
/** The sentence around a selected word. Nothing when the word stands alone, as in a cell of a table. */
export function sentenceAround(block: string, text: string) {
  const plain = block.replace(/\s+/g, " ").trim();
  const sentence = (plain.match(/[^.!?。！？]+[.!?。！？]*/g) ?? []).find((s) => s.includes(text))?.trim() ?? "";
  return sentence === text || sentence.length > 600 ? "" : sentence;
}
export const quoteOf = (text: string) => "> " + text + "\n\n";

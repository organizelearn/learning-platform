import { shuffle } from "./types";

// The browser can group Han characters into words for easier tapping. Scoring
// uses individual characters so it doesn't depend on the device's dictionary.
const han = /\p{Script=Han}/u;
function units(text: string) {
  return text.normalize("NFC").match(
    /\p{Script=Han}|\d+(?:[.,:]\d+)+%?|[\p{Script=Latin}\p{M}\d]+(?:['’‐‑-][\p{Script=Latin}\p{M}\d]+)*%?/gu,
  ) ?? [];
}

export function orderText(words: string[]) {
  return words.join(" ").replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, "");
}

export function orderWords(text: string) {
  const parts = units(text);
  if (new Set(parts).size < 2 || orderText(parts).length > 1000) return [];
  if (!han.test(text) || !Intl.Segmenter) return parts;
  const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
  const words = text.split(/(\p{Script=Han}+)/u).flatMap((run) =>
    han.test(run)
      ? Array.from(segmenter.segment(run), (s) => s.segment)
      : units(run),
  );
  return new Set(words).size > 1 ? words : parts;
}

// Each occurrence has its own slot, including identical words.
export function wordBank(words: string[], seed: string) {
  if (words.length < 2) return words.slice();
  const bank = shuffle(words, seed);
  if (bank.every((word, i) => word === words[i])) bank.push(bank.shift()!);
  return bank;
}

// Keep the correct prefix, then place exactly one more word.
export function suggestOrder(words: string[], bank: string[], picked: number[]) {
  const prefix: number[] = [];
  for (const id of picked) {
    if (bank[id] !== words[prefix.length]) break;
    prefix.push(id);
  }
  const next = bank.findIndex((w, id) => w === words[prefix.length] && !prefix.includes(id));
  return next < 0 ? prefix : [...prefix, next];
}

// A submission must contain all and only the original units, including repeats.
export function scoreOrder(text: string, response: string) {
  const original = units(text);
  const given = units(response);
  if (
    new Set(original).size < 2 ||
    original.length !== given.length ||
    original.toSorted().join(" ") !== given.toSorted().join(" ")
  ) return undefined;
  const matches = original.filter((word, i) => word === given[i]).length;
  return matches === original.length ? 100 : Math.min(99, Math.round(100 * matches / original.length));
}

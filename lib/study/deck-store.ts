import { createHash } from "node:crypto";
import { deckKey, deckMinutes, deckTopic, type Deck } from "./deck";
import type { DeckInput } from "./deck-input";
import { docVersion, latestDoc, listDocs, saveDoc, type Doc } from "./docs";
import { StudyError, type Catalog, type Entry } from "./logic";
import { packEntries } from "./packs";
import type { Settings } from "./settings";
import { catalogFor, type Actor } from "./store";
import { skillsOf, wordLists, type Card, type Question, type Submission, type Track } from "./types";

export const ownerOf = (actor: Actor) => (actor.demo ? "demo" : actor.owner);
export async function saveDeck(actor: Actor, input: DeckInput) {
  if (input.owner !== ownerOf(actor)) throw new StudyError("Bộ bài này thuộc tài khoản khác nên không lưu.", 403);
  const version = input.baseVersion + 1;
  const doc = await saveDoc<Deck>(actor, "deck:" + input.key, input, (old) => {
    // A part keeps its version while it stays the same, so results still belong to it.
    const stamp = <T extends { id: string; version?: number }>(parts: T[], before: T[] = []) =>
      parts.map((p) => {
        const was = before.find((b) => b.id === p.id);
        const same = was && JSON.stringify(sorted({ ...was, version: 0 })) === JSON.stringify(sorted({ ...p, version: 0 }));
        return { ...p, version: same ? (was.version ?? version) : version };
      });
    return { ...input.value, cards: stamp(input.value.cards, old?.cards), questions: stamp(input.value.questions, old?.questions) };
  });
  return summary(doc);
}
const sorted = (o: object) => Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
const summary = ({ key, version, at, value }: Doc<Deck>) => ({ key: key.slice("deck:".length), version, at, title: value.title, archived: !!value.archived });
export const listDecks = async (actor: Actor) => (await listDocs<Deck>(actor, "deck")).map(summary);
export async function readDeck(actor: Actor, key: string) {
  const doc = (await listDocs<Deck>(actor, "deck")).find((d) => d.key === "deck:" + key);
  if (!doc) throw new StudyError("Không tìm thấy bộ bài.", 404);
  return { ...summary(doc), value: doc.value };
}

const tracks: Record<Deck["lang"], Track> = { vi: "Kiến thức", en: "Tiếng Anh", zh: "Tiếng Trung" };
/** One saved version of a deck as a lesson, with its answers apart like in any other lesson. */
export function deckEntry({ key, version, value: deck }: Pick<Doc<Deck>, "key" | "version" | "value">): Entry {
  const id = key.slice("deck:".length);
  const cards: Card[] = deck.cards.map((c) => ({
    id: c.id, version: c.version ?? version, term: c.term, meaning: c.meaning,
    pronunciation: c.pronunciation ?? "", context: c.context ?? "",
    ...Object.fromEntries(wordLists.flatMap((k) => (c[k]?.length ? [[k, c[k]]] : []))),
    ...(c.cloze ? { cloze: c.cloze } : {}),
  }));
  const questions: Question[] = deck.questions.map((q) => ({
    id: q.id, version: q.version ?? version, prompt: q.prompt, choices: q.choices ?? [],
    ...(q.type === "fill" ? { type: "fill" as const } : { ...(q.skill ? { skill: q.skill } : {}), ...(q.listen ? { listen: q.listen } : {}) }),
  }));
  const keys = Object.fromEntries(deck.questions.map((q) => [q.id, { answer: q.answer, explanation: q.explanation ?? "" }]));
  const fills = questions.filter((q) => q.type).length;
  return {
    lesson: {
      item: {
        id: deckTopic(id),
        title: deck.title,
        track: tracks[deck.lang],
        level: "Bộ của tôi",
        number: 0,
        keyword: deck.cards[0]?.term ?? deck.title,
        minutes: deckMinutes(deck),
        version,
        deckVersion: version,
        quiz: questions.length > 0,
        // Only what has to be read again. Mending a question does not undo "đã học".
        revision: "deck-" + createHash("sha256").update(JSON.stringify([deck.title, deck.reading])).digest("hex").slice(0, 32),
        ...(cards.length ? { cardId: cards[0].id } : {}),
        ...(cards.length > 1 ? { cardIds: cards.map((c) => c.id), terms: cards.map((c) => c.term) } : {}),
        ...(questions.length > 1 ? { questionCount: questions.length } : {}),
        ...(fills ? { fills } : {}),
        ...skillsOf(cards, questions),
        ...(deck.tags?.length ? { tags: deck.tags } : {}),
      },
      reading: deck.reading,
      ...(cards.length ? { card: cards[0] } : {}),
      ...(cards.length > 1 ? { cards } : {}),
      ...(questions.length ? { question: questions[0] } : {}),
      ...(questions.length > 1 ? { questions } : {}),
    },
    ...(questions.length ? { key: keys[questions[0].id], keys } : {}),
  };
}

/** The published lessons, enabled built-in packs, and the owner's own decks. */
export async function studyCatalog(actor: Actor): Promise<Catalog> {
  const [catalog, decks, settingsDoc] = await Promise.all([
    catalogFor(actor),
    listDocs<Deck>(actor, "deck"),
    latestDoc<Settings>(actor, "settings"),
  ]);
  const own = decks.filter((d) => !d.value.archived).sort((a, b) => a.value.title.localeCompare(b.value.title, "vi"));
  const packs = packEntries(settingsDoc?.value.enabledPacks);
  return own.length || packs.length
    ? { ...catalog, entries: [...catalog.entries, ...packs, ...own.map(deckEntry)] }
    : catalog;
}
/** Grading uses the version that was open, also for an answer that arrives days later. */
export async function deckCatalog(actor: Actor, input: Submission): Promise<Catalog> {
  const doc = await docVersion<Deck>(actor, "deck:" + deckKey(input.topicId), input.deckVersion!);
  if (!doc) throw new StudyError("Không tìm thấy phiên bản này của bộ bài.", 404);
  return { digest: input.digest, entries: [deckEntry(doc)] };
}

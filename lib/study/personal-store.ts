import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { docVersions, insertDocs, latestDoc, listDocs, saveDoc } from "./docs";
import { StudyError, type Catalog } from "./logic";
import { buildDeck, toSrs } from "./review";
import {
  defaults,
  gameXp,
  typingSpeed,
  validTimezone,
  type BackupMark,
  type Game,
  type Settings,
} from "./settings";
import { PACK_IDS } from "./packs";
import { SRS_VERSION, type Rules } from "./srs";
import { deckInput } from "./deck-input";
import { saveDeck, studyCatalog } from "./deck-store";
import { historyFor, type Actor } from "./store";
import { setLock } from "./usage";
import { dayFormatter } from "./review";
import { cardItems } from "./types";
import { LIST_LIMIT, senseKey, wordCard, wordCardOf, type Note, type Saved, type Word } from "./words";

const defaultZone = () => process.env.STUDY_TIMEZONE || "Asia/Ho_Chi_Minh";
const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).optional();
const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (s) => !s || /^https:\/\/\S+$/i.test(s) || /^\/api\/study\/image\/[a-zA-Z0-9_-]+$/.test(s),
    "Chỉ chấp nhận URL https:// hoặc ảnh tải lên Study Hub.",
  )
  .optional();
const cefrSchema = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional();
const related = z.array(text(120)).max(LIST_LIMIT).optional();
const word = z
  .object({
    lang: z.enum(["en", "zh"]),
    term: text(120),
    meaning: text(500),
    pronunciation: optional(160),
    context: optional(600),
    contextVi: optional(600),
    partOfSpeech: optional(40),
    group: optional(60),
    emoji: optional(16),
    imageUrl: imageUrlSchema,
    cefr: cefrSchema,
    tags: z.array(text(40)).max(20).optional(),
    wordFamily: related,
    synonyms: related,
    collocations: related,
    cloze: optional(600).refine((s) => !s || /_{3,}/.test(s), "Câu điền khuyết cần chỗ trống viết bằng ____."),
    archived: z.boolean().optional(),
  })
  .strict();
const note = z
  .object({
    title: text(200),
    body: z.string().max(50_000),
    tags: z.array(text(40)).max(20),
    pinned: z.boolean(),
    links: z
      .array(
        z
          .object({
            id: z.string().regex(/^topic-[a-z0-9-]+$/).max(80),
            branch: z.enum(["lesson", "academic", "general"]).optional(),
            index: z.number().int().min(0).max(500).optional(),
            text: z.string().max(600).optional(),
          })
          .strict(),
      )
      .max(50),
    archived: z.boolean().optional(),
  })
  .strict();
const base = { id: z.uuid(), baseVersion: z.number().int().min(0) };
export const personalInput = z.discriminatedUnion("op", [
  // Each row brings its own ID, so sending the list again adds nothing.
  z
    .object({
      op: z.literal("words"),
      id: z.uuid(),
      rows: z.array(z.object({ key: z.uuid(), value: word }).strict()).min(1).max(500),
    })
    .strict(),
  z.object({ op: z.literal("word"), ...base, key: z.uuid(), value: word }).strict(),
  z
    .object({
      op: z.literal("reclassify"),
      id: z.uuid(),
      updates: z
        .array(
          z
            .object({
              key: z.uuid(),
              baseVersion: z.number().int().min(1),
              group: optional(60),
              cefr: cefrSchema,
            })
            .strict(),
        )
        .min(1)
        .max(500),
    })
    .strict(),
  z.object({ op: z.literal("note"), ...base, key: z.uuid(), value: note }).strict(),
  z
    .object({
      op: z.literal("notes"),
      id: z.uuid(),
      rows: z.array(z.object({ key: z.uuid(), value: note }).strict()).min(1).max(50),
    })
    .strict(),
  z
    .object({
      op: z.literal("rules"),
      ...base,
      algorithm: z.enum(["streak", "leitner", "fsrs"]),
      cards: z.array(z.string().max(80)).min(1).max(3000),
    })
    .strict(),
  z.object({ op: z.literal("undo-rules"), ...base }).strict(),
  deckInput,
  z
    .object({
      op: z.literal("backup"),
      id: z.uuid(),
      counts: z.record(z.string().max(40), z.number().int().min(0)),
      digest: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .strict(),
  z
    .object({
      op: z.literal("usage"),
      id: z.uuid(),
      service: z.enum(["db", "files"]),
      locked: z.boolean(),
    })
    .strict(),
  // Points of the matching game. They touch no schedule, score or report.
  z
    .object({
      op: z.literal("game"),
      ...base,
      pairs: z.number().int().min(2).max(8),
      misses: z.number().int().min(0).max(500),
    })
    .strict(),
  // The speed challenge. Copying says nothing about memory, so no card is named here.
  z
    .object({
      op: z.literal("speed"),
      ...base,
      lang: z.enum(["en", "zh"]),
      right: z.number().int().min(0).max(300),
      wrong: z.number().int().min(0).max(300),
      chars: z.number().int().min(0).max(5000),
      ms: z.number().int().min(1000).max(600_000),
    })
    .strict()
    .refine((x) => x.right + x.wrong > 0),
  z
    .object({
      op: z.literal("settings"),
      ...base,
      value: z
        .object({
          timezone: z.string().refine(validTimezone),
          backupDays: z.number().int().min(0).max(365),
          studyAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
          games: z.boolean(),
          drafts: z.boolean(),
          dailyGoal: z.number().int().min(1).max(200).optional(),
          enabledPacks: z.array(z.enum(PACK_IDS)).max(PACK_IDS.length).optional(),
        })
        .strict(),
    })
    .strict(),
]);
export type PersonalInput = z.infer<typeof personalInput>;

const saved = <T>({ key, version, at, value }: Saved<T>): Saved<T> => ({
  key: key.slice(key.indexOf(":") + 1),
  version,
  at,
  value,
});

export async function settingsFor(actor: Actor) {
  const doc = await latestDoc<Settings>(actor, "settings");
  return {
    version: doc?.version ?? 0,
    value: { ...defaults(defaultZone()), ...doc?.value },
  };
}
export const todayIn = (timezone: string) => dayFormatter(timezone)(new Date());

export async function gameFor(actor: Actor) {
  const doc = await latestDoc<Game>(actor, "game");
  return { version: doc?.version ?? 0, plays: 0, xp: 0, ...doc?.value };
}

export const listWords = async (actor: Actor) =>
  (await listDocs<Word>(actor, "word")).map(saved);
export const activeWords = async (actor: Actor) =>
  (await listWords(actor)).filter((w) => !w.value.archived);
export const listNotes = async (actor: Actor) =>
  (await listDocs<Note>(actor, "note"))
    .map(saved)
    .filter((n) => !n.value.archived)
    .sort(
      (a, b) =>
        Number(b.value.pinned) - Number(a.value.pinned) || b.at.localeCompare(a.at),
    );

// Chosen schedules, over the state that came with imported words.
export async function rulesFor(actor: Actor, words: Saved<Word>[]) {
  const doc = await latestDoc<Rules>(actor, "rules");
  const rules: Rules = {};
  for (const { key, value } of words)
    if (value.legacy?.review)
      rules[wordCard(key)] = {
        algorithm: "keep",
        base: value.legacy.review,
        asOf: value.legacy.exportedAt,
      };
  return { version: doc?.version ?? 0, rules: { ...rules, ...doc?.value } };
}

// The published lessons plus the owner's words, for grading an answer to one of them.
export async function withWords(actor: Actor, catalog: Catalog): Promise<Catalog> {
  const words = (await activeWords(actor)).map(wordCardOf);
  return {
    ...catalog,
    entries: [
      ...catalog.entries,
      ...words.map(({ item, card }) => ({ lesson: { item, card, reading: "" } })),
    ],
  };
}

export async function savePersonal(actor: Actor, input: PersonalInput) {
  switch (input.op) {
    case "words": {
      const known = await listWords(actor);
      const mine = new Set(input.rows.map((r) => r.key));
      const senses = new Set(
        known
          .filter((w) => !w.value.archived && !mine.has(w.key))
          .map((w) => senseKey(w.value)),
      );
      for (const { value } of input.rows) {
        const sense = senseKey(value);
        if (senses.has(sense))
          throw new StudyError(`“${value.term}” với nghĩa này đã có. Hãy xem lại danh sách.`, 409);
        senses.add(sense);
      }
      const at = new Date().toISOString();
      const docs = await insertDocs<Word>(
        actor,
        input.rows.map(({ key, value }) => ({
          id: key,
          key: "word:" + key,
          version: 1,
          at,
          digest: createHash("sha256").update(JSON.stringify(value)).digest("hex"),
          value,
        })),
      );
      return { words: docs.map((d) => wordCardOf(saved(d))) };
    }
    case "word": {
      const same = (await activeWords(actor)).find(
        (w) => w.key !== input.key && senseKey(w.value) === senseKey(input.value),
      );
      if (same && !input.value.archived)
        throw new StudyError("Từ với nghĩa này đã có.", 409);
      return saved(
        await saveDoc<Word>(actor, "word:" + input.key, input, (old) => ({
          ...input.value,
          ...(old?.legacy ? { legacy: old.legacy } : {}),
        })),
      );
    }
    case "reclassify": {
      const out: Saved<Word>[] = [];
      for (const u of input.updates) {
        const opId = createHash("sha256")
          .update(`${input.id}:${u.key}`)
          .digest("hex");
        const formatted = `${opId.slice(0, 8)}-${opId.slice(8, 12)}-4${opId.slice(13, 16)}-a${opId.slice(17, 20)}-${opId.slice(20, 32)}`;
        const doc = await saveDoc<Word>(
          actor,
          "word:" + u.key,
          { id: formatted, baseVersion: u.baseVersion },
          (old) => {
            if (!old) throw new StudyError("Không tìm thấy từ cần phân loại.", 404);
            return {
              ...old,
              ...(u.group !== undefined ? { group: u.group || undefined } : {}),
              ...(u.cefr !== undefined ? { cefr: u.cefr } : {}),
            };
          },
          u,
        );
        out.push(saved(doc));
      }
      return { updated: out.length };
    }
    case "note":
      return saved(
        await saveDoc<Note>(actor, "note:" + input.key, input, (old) => ({
          ...input.value,
          ...(old?.legacy ? { legacy: old.legacy } : {}),
        })),
      );
    case "notes": {
      const at = new Date().toISOString();
      const docs = await insertDocs<Note>(
        actor,
        input.rows.map(({ key, value }) => ({
          id: key,
          key: "note:" + key,
          version: 1,
          at,
          digest: createHash("sha256").update(JSON.stringify(value)).digest("hex"),
          value,
        })),
      );
      return { notes: docs.map(saved) };
    }
    case "deck":
      return saveDeck(actor, input);
    case "rules": {
      const [catalog, words, events, { value: settings }] = await Promise.all([
        studyCatalog(actor),
        activeWords(actor),
        historyFor(actor),
        settingsFor(actor),
      ]);
      const { rules } = await rulesFor(actor, words);
      const deck = buildDeck(
        cardItems({
          items: catalog.entries.map((e) => e.lesson.item),
          words: words.map(wordCardOf),
        }),
        events,
        todayIn(settings.timezone),
        settings.timezone,
        rules,
      );
      const states = new Map(
        [...deck.due, ...deck.fresh, ...deck.later].map((d) => [d.cardId, d.state]),
      );
      if (input.cards.some((c) => !states.has(c)))
        throw new StudyError("Có thẻ không còn trong danh sách ôn.", 409);
      const now = new Date().toISOString();
      const doc = await saveDoc<Rules>(actor, "rules", input, (old) => {
        const next: Rules = { ...old };
        for (const card of input.cards) {
          const state = states.get(card);
          // A state that was taken over once stays the base, so nothing is lost by going back.
          const from = rules[card] ?? {
            asOf: now,
            ...(state ? { base: toSrs(state) } : {}),
          };
          next[card] = {
            ...from,
            algorithm: input.algorithm,
            ...(input.algorithm === "fsrs" ? { engine: SRS_VERSION } : {}),
          };
        }
        return next;
      });
      return { version: doc.version, rules: (await rulesFor(actor, words)).rules };
    }
    case "undo-rules": {
      const versions = await docVersions<Rules>(actor, "rules", 2);
      const doc = await saveDoc<Rules>(
        actor,
        "rules",
        input,
        () => versions.find((v) => v.version === input.baseVersion - 1)?.value ?? {},
      );
      const words = await activeWords(actor);
      return { version: doc.version, rules: (await rulesFor(actor, words)).rules };
    }
    case "backup":
      return saveBackupMark(actor, { counts: input.counts, digest: input.digest }, input.id);
    case "usage":
      return setLock(actor, input.service, input.locked);
    case "game": {
      const doc = await saveDoc<Game>(actor, "game", input, (old) => ({
        ...old,
        plays: (old?.plays ?? 0) + 1,
        xp: (old?.xp ?? 0) + gameXp(input.pairs, input.misses),
      }));
      return { version: doc.version, ...doc.value };
    }
    case "speed": {
      const { lang, right, wrong, chars, ms } = input;
      const now = { speed: typingSpeed(chars, ms, lang), accuracy: Math.round((100 * right) / (right + wrong)) };
      const doc = await saveDoc<Game>(actor, "game", input, (old) => {
        const before = old?.best?.[lang];
        return {
          plays: (old?.plays ?? 0) + 1,
          xp: (old?.xp ?? 0) + (right ? gameXp(right, wrong) : 0),
          best: { ...old?.best, [lang]: before && before.speed >= now.speed ? before : now },
        };
      });
      return { version: doc.version, ...doc.value };
    }
    case "settings": {
      const doc = await saveDoc<Settings>(actor, "settings", input, () => input.value);
      return { version: doc.version, value: doc.value };
    }
  }
}

export const lastBackup = async (actor: Actor) =>
  (await latestDoc<BackupMark>(actor, "backup"))?.value.at;
// Written only after the copy is complete. A dismissed reminder never counts as one.
export async function saveBackupMark(
  actor: Actor,
  mark: Omit<BackupMark, "at">,
  id: string = randomUUID(),
) {
  const last = await latestDoc<BackupMark>(actor, "backup");
  const doc = await saveDoc<BackupMark>(
    actor,
    "backup",
    { id, baseVersion: last?.id === id ? last.version - 1 : (last?.version ?? 0) },
    () => ({ ...mark, at: new Date().toISOString() }),
    { id, ...mark },
  );
  return doc.value;
}

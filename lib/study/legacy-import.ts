import { createHash } from "node:crypto";
import { z } from "zod";
import { inspectBackup } from "./legacy";
import type { Srs } from "./srs";
import type { Note, Word } from "./words";

// LearnAndType backup v1 → own words and notes, plus an archive that keeps every old row as it was.
const at = z.number().int().positive();
const maybe = z.string().optional();
const review = z.object({
  box: z.number().int().min(0).max(5),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  lastSeenAt: at,
  nextReviewAt: at,
  firstLearnedAt: at.nullable(),
  masteredAt: at.nullable(),
  stability: z.number().optional(),
  difficulty: z.number().optional(),
  reps: z.number().optional(),
  lapses: z.number().optional(),
  fsrsState: z.number().optional(),
  scheduledDays: z.number().optional(),
  lastReviewAt: at.optional(),
});
const word = z.looseObject({
  id: z.string().min(1),
  topicId: z.string().min(1),
  word: z.string().trim().min(1),
  meaningVi: z.string().trim().min(1),
  ipa: maybe,
  partOfSpeech: maybe,
  example: maybe,
  exampleVi: maybe,
  tags: z.array(z.string()).optional(),
});
const note = z.looseObject({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()).default([]),
  pinned: z.boolean().default(false),
  createdAt: at,
  updatedAt: at,
});
type Raw = Record<string, unknown> & { id: string | number };
export type Table = { source: number; matched: number; held: number };
export type Archive = {
  profile: string;
  exportedAt: string;
  // The exact file this came from. The file itself is never changed.
  sha256: string;
  tables: Record<string, Raw[]>;
  // (source table, old ID) → new ID
  map: { kind: string; oldId: string; newId: string }[];
  images: { id: string; mime: string; bytes: number; sha256: string }[];
};
export type Conversion = {
  words: { key: string; value: Word }[];
  notes: { key: string; value: Note }[];
  archive: Archive;
  archiveKey: string;
  tables: Record<string, Table>;
  // Rows that cannot be moved yet, with the reason. Any one of them stops the import.
  held: { kind: string; oldId: string; reason: string }[];
};

const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
// The same source, table and old ID always give the same new ID.
export function legacyId(profile: string, kind: string, oldId: string | number) {
  const h = sha(JSON.stringify(["LearnAndType", profile, kind, String(oldId)]));
  const variant = "89ab"[parseInt(h[16], 16) % 4];
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function convertBackup(
  raw: string,
  profile: string,
  dayOf: (at: string) => string,
  // Words that the old app shipped with. Its backup names them but does not contain them.
  dictionary: unknown[] = [],
): Conversion {
  const data = JSON.parse(raw.replace(/^\uFEFF/, "")) as Record<string, Raw[]> & {
    exportedAt: number;
  };
  // Checks the format, duplicate keys and dates before anything is read further.
  inspectBackup(data);
  const exportedAt = new Date(data.exportedAt).toISOString();
  const table = (name: string) => (Array.isArray(data[name]) ? data[name] : []);
  const held: Conversion["held"] = [];
  const map: Archive["map"] = [];
  const iso = (n: number) => new Date(n).toISOString();
  const day = (n: number) => dayOf(iso(n));

  const own = table("words");
  const ownIds = new Set(own.map((w) => w.id));
  const progress = new Map(
    table("progress").map((p) => [p.wordId as string, p]),
  );
  // Only the shipped words that the history mentions are taken along.
  const used = new Set([
    ...progress.keys(),
    ...table("attempts").map((a) => a.wordId as string),
  ]);
  const shipped = (dictionary as Raw[]).filter(
    (w) => used.has(w.id as string) && !ownIds.has(w.id),
  );
  const topics = new Map(
    table("topics").map((t) => [t.id, String(t.name ?? t.id)]),
  );
  const words: Conversion["words"] = [];
  const good = new Set<string>();
  for (const row of [...own, ...shipped]) {
    const parsed = word.safeParse(row);
    const oldId = String(row.id);
    if (!parsed.success) {
      held.push({
        kind: "word",
        oldId,
        reason: "Thiếu " + parsed.error.issues[0].path.join("."),
      });
      continue;
    }
    const w = parsed.data;
    const key = legacyId(profile, "word", oldId);
    const p = progress.get(oldId);
    const state = p && review.safeParse(p);
    if (state && !state.success) {
      held.push({
        kind: "progress",
        oldId,
        reason: "Lịch ôn sai định dạng " + state.error.issues[0].path.join("."),
      });
      continue;
    }
    good.add(oldId);
    map.push({ kind: "word", oldId, newId: key });
    const old = state?.data;
    const srs: Srs | undefined = old && {
      box: old.box,
      correct: old.correct,
      wrong: old.wrong,
      dueOn: day(old.nextReviewAt),
      lastSeenOn: day(old.lastSeenAt),
      ...(old.firstLearnedAt ? { firstLearnedAt: iso(old.firstLearnedAt) } : {}),
      ...(old.masteredAt ? { masteredAt: iso(old.masteredAt) } : {}),
      ...(old.stability !== undefined && old.difficulty !== undefined
        ? {
            stability: old.stability,
            difficulty: old.difficulty,
            reps: old.reps ?? 0,
            lapses: old.lapses ?? 0,
            fsrsState: old.fsrsState ?? 2,
            scheduledDays: old.scheduledDays ?? 0,
            lastReviewOn: day(old.lastReviewAt ?? old.lastSeenAt),
          }
        : {}),
    };
    const {
      id: _id,
      topicId,
      word: term,
      meaningVi,
      ipa,
      partOfSpeech,
      example,
      exampleVi,
      tags,
      ...extra
    } = w;
    void _id;
    words.push({
      key,
      value: {
        lang: "en",
        term,
        meaning: meaningVi,
        ...(ipa?.trim() ? { pronunciation: ipa.trim() } : {}),
        ...(example?.trim() ? { context: example.trim() } : {}),
        ...(exampleVi?.trim() ? { contextVi: exampleVi.trim() } : {}),
        ...(partOfSpeech?.trim() ? { partOfSpeech: partOfSpeech.trim() } : {}),
        group: (topics.get(topicId) ?? topicId).slice(0, 60),
        ...(tags?.length ? { tags } : {}),
        legacy: {
          profile,
          oldId,
          exportedAt,
          // A word that was only copied has no schedule yet.
          ...(srs && srs.box > 0 ? { review: srs } : {}),
          extra: { ...extra, topicId },
        },
      },
    });
  }
  const notes: Conversion["notes"] = [];
  for (const row of table("notes")) {
    const parsed = note.safeParse(row);
    if (!parsed.success) {
      held.push({
        kind: "note",
        oldId: String(row.id),
        reason: "Thiếu " + parsed.error.issues[0].path.join("."),
      });
      continue;
    }
    const n = parsed.data;
    const key = legacyId(profile, "note", n.id);
    map.push({ kind: "note", oldId: n.id, newId: key });
    notes.push({
      key,
      value: {
        title: n.title.trim() || "Ghi chú",
        body: n.body,
        tags: n.tags,
        pinned: n.pinned,
        links: [],
        legacy: {
          profile,
          oldId: n.id,
          createdAt: iso(n.createdAt),
          updatedAt: iso(n.updatedAt),
        },
      },
    });
  }

  // History stays as it was: readable, never replayed. A row that points nowhere is held.
  const sessions = new Set(table("sessions").map((s) => s.id));
  const texts = new Set(table("texts").map((t) => t.id));
  const missing = {
    word: (r: Raw) => !good.has(r.wordId as string),
    session: (r: Raw) => !sessions.has(r.sessionId as number),
    text: (r: Raw) => !texts.has(r.textId as string),
  };
  const tables: Conversion["tables"] = {};
  const count = (name: string, kind: string, tests: [keyof typeof missing, string][]) => {
    let bad = 0;
    for (const r of table(name)) {
      const oldId = String(r.id ?? r.wordId ?? r.textId);
      const fail = tests.find(([t]) => missing[t](r));
      if (fail) {
        ++bad;
        if (!held.some((h) => h.kind === kind && h.oldId === oldId))
          held.push({ kind, oldId, reason: fail[1] });
      } else if (r.id !== undefined && kind !== "progress")
        map.push({ kind, oldId, newId: legacyId(profile, kind, oldId) });
    }
    tables[name] = { source: table(name).length, matched: table(name).length - bad, held: bad };
  };
  tables.words = {
    source: own.length,
    matched: own.filter((w) => good.has(String(w.id))).length,
    held: own.filter((w) => !good.has(String(w.id))).length,
  };
  tables.notes = {
    source: table("notes").length,
    matched: notes.length,
    held: table("notes").length - notes.length,
  };
  count("topics", "topic", []);
  count("sessions", "session", []);
  count("texts", "text", []);
  const noWord = "Từ gốc không có trong bản sao, cần từ điển của gói đã cài";
  count("progress", "progress", [["word", noWord]]);
  count("attempts", "attempt", [
    ["word", noWord],
    ["session", "Phiên gốc không có trong bản sao"],
  ]);
  const noText = "Đoạn gốc không có trong bản sao";
  count("textProgress", "textProgress", [["text", noText]]);
  count("textAttempts", "textAttempt", [
    ["text", noText],
    ["session", "Phiên gốc không có trong bản sao"],
  ]);
  const images = table("images").map((i) => {
    const bytes = Buffer.from(String(i.dataUrl ?? "").split(",")[1] ?? "", "base64");
    return {
      id: String(i.id),
      mime: String(i.mime ?? ""),
      bytes: bytes.length,
      sha256: sha(bytes),
    };
  });
  tables.images = { source: images.length, matched: images.length, held: 0 };
  const keep = [
    "topics",
    "sessions",
    "attempts",
    "progress",
    "texts",
    "textProgress",
    "textAttempts",
  ];
  return {
    words,
    notes,
    archiveKey: legacyId(profile, "archive", "v1"),
    archive: {
      profile,
      exportedAt,
      sha256: sha(raw),
      tables: Object.fromEntries(keep.map((k) => [k, table(k)])),
      map,
      images,
    },
    tables,
    held,
  };
}

// Adds a newer export of the same profile. Rows are only added, an old row that changed is reported.
export function mergeArchive(old: Archive | undefined, next: Archive) {
  if (!old) return { archive: next, conflicts: [] as string[] };
  const conflicts: string[] = [];
  const tables: Archive["tables"] = {};
  for (const name of new Set([...Object.keys(old.tables), ...Object.keys(next.tables)])) {
    const id = (r: Raw) => String(r.id ?? r.wordId ?? r.textId);
    const rows = new Map((old.tables[name] ?? []).map((r) => [id(r), r]));
    for (const r of next.tables[name] ?? []) {
      const before = rows.get(id(r));
      // Progress is a snapshot that moves on. History rows must never differ.
      const fixed = ["sessions", "attempts", "textAttempts"].includes(name);
      if (before && fixed && canonical(before) !== canonical(r))
        conflicts.push(`${name} ${id(r)}`);
      rows.set(id(r), r);
    }
    tables[name] = [...rows.values()];
  }
  const map = new Map([...old.map, ...next.map].map((m) => [m.kind + ":" + m.oldId, m]));
  const images = new Map([...old.images, ...next.images].map((i) => [i.id, i]));
  return {
    archive: { ...next, tables, map: [...map.values()], images: [...images.values()] },
    conflicts,
  };
}
const canonical = (r: Raw) =>
  JSON.stringify(Object.entries(r).sort(([a], [b]) => a.localeCompare(b)));

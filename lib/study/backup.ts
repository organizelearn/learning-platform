import { createHash } from "node:crypto";
import { z } from "zod";
import { wordImageKey, wordImagePath } from "../storage/word-key";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { deckMarkdown, type Deck } from "./deck";
import type { Doc } from "./docs";
import type { ImportState } from "./import";
import { noteMarkdown, wordMarkdown, type Note, type Word } from "./words";

// A copy is a set of files plus a manifest that names every one of them with its checksum.
// Accounts, sessions, passwords and rate limits are never part of it.
export const BACKUP_VERSION = 1;
// Parents before children, so rows can be added in this order.
export const studyTables = ["StudyEdition", "StudyPointer", "StudyDoc", "StudyEvent", "ReadingState"] as const;
export const tables = [
  "Item",
  "Tag",
  "ItemTag",
  "Collection",
  "CollectionItem",
  "Note",
  "Board",
  ...studyTables,
] as const;
export type Table = (typeof tables)[number];
type Row = Record<string, unknown>;
export type Rows = Partial<Record<Table, Row[]>>;

export const manifestSchema = z
  .object({
    app: z.literal("StudyHub"),
    schemaVersion: z.literal(BACKUP_VERSION),
    snapshotAt: z.iso.datetime(),
    // Practice data of the demo must not end up in the real library.
    demo: z.boolean(),
    counts: z.partialRecord(z.enum(tables), z.number().int().min(0)),
    files: z.array(
      z
        .object({
          path: z.string().regex(/^(?!.*(^|\/)\.\.?(\/|$))[^\\:*?"<>|]+$/),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          bytes: z.number().int().min(0),
        })
        .strict(),
    ),
    // Uploads that were already gone when the copy was made.
    missing: z.array(z.string()),
  })
  .strict();
export type Manifest = z.infer<typeof manifestSchema>;
export type FileEntry = Manifest["files"][number];
export const sha256 = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
export const entryOf = (path: string, data: string | Uint8Array): FileEntry => ({
  path,
  sha256: sha256(data),
  bytes: Buffer.byteLength(data),
});

type Reader = Pick<PrismaClient, "$transaction">;
type AnyModel = {
  findMany(args?: object): Promise<Row[]>;
  createMany(args: { data: Row[] }): Promise<{ count: number }>;
  count(): Promise<number>;
};
const model = (db: object, table: Table) =>
  (db as Record<string, AnyModel>)[table[0].toLowerCase() + table.slice(1)];

// One moment in time for every table. Soft-deleted rows are included.
export function readTables(db: Reader, ownerId: string, names: readonly Table[] = tables) {
  return db.$transaction(
    async (tx) => {
      const rows: Rows = {};
      for (const name of names)
        rows[name] = JSON.parse(
          JSON.stringify(
            await model(tx, name).findMany(
              name === "StudyDoc" || name === "StudyEvent" || name === "ReadingState" ? { where: { ownerId } } : {},
            ),
          ),
        );
      return rows;
    },
    { isolationLevel: "RepeatableRead", timeout: 120_000 },
  );
}

const safe = (name: string) => name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80);
// The same rows as files: JSON to restore from, Markdown to read without this app.
export function tableFiles(rows: Rows, today: string): { path: string; text: string }[] {
  const files = Object.entries(rows).map(([name, list]) => ({
    path: `tables/${name}.json`,
    text: JSON.stringify(list, null, 1),
  }));
  const latest = new Map<string, Doc<unknown>>();
  for (const row of rows.StudyDoc ?? []) {
    const doc = row.doc as Doc<unknown>;
    if ((latest.get(doc.key)?.version ?? 0) < doc.version) latest.set(doc.key, doc);
  }
  for (const [key, { value }] of latest) {
    const [kind, id = ""] = key.split(":");
    if (kind === "word")
      files.push({
        path: `markdown/words/${safe(id)}.md`,
        text: wordMarkdown(value as Word, id, today).text,
      });
    if (kind === "note")
      files.push({ path: `markdown/notes/${safe(id)}.md`, text: noteMarkdown(value as Note) });
    if (kind === "deck") {
      const deck = deckMarkdown(id, value as Deck, today);
      for (const f of deck.files) files.push({ path: `markdown/decks/${safe(id)}/${f.name}`, text: f.text });
    }
    if (kind === "import")
      for (const r of (value as ImportState).records)
        files.push({
          path: "markdown/" + r.path,
          text: `---\n${Object.entries(r.metadata)
            .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
            .join("\n")}\n---\n\n${r.body}`,
        });
  }
  for (const n of rows.Note ?? [])
    if (n.contentText)
      files.push({ path: `markdown/library/${safe(String(n.id))}.md`, text: String(n.contentText) });
  return files;
}
export const countRows = (rows: Rows): Manifest["counts"] =>
  Object.fromEntries(Object.entries(rows).map(([name, list]) => [name, list.length]));
// Include earlier revisions, so a restored notebook can still show its history.
export function wordKeys(rows: Rows) {
  const keys = new Set<string>();
  for (const row of rows.StudyDoc ?? []) {
    const doc = row.doc as Doc<Word>;
    if (!doc.key.startsWith("word:")) continue;
    const match = wordImagePath.exec(doc.value.imageUrl ?? "");
    if (match) keys.add(wordImageKey(String(row.ownerId), match[1]));
  }
  return [...keys];
}

export function storedKeys(rows: Rows) {
  const keys = new Set(wordKeys(rows));
  for (const item of rows.Item ?? []) {
    for (const key of [item.storageKey, (item.meta as { thumbKey?: unknown } | null)?.thumbKey])
      if (typeof key === "string" && key) keys.add(key);
  }
  return [...keys];
}

// A single file with the study part, small enough to save from the browser.
export type Copy = { manifest: Manifest; files: Record<string, string> };
export function makeCopy(rows: Rows, demo: boolean, now = new Date()): Copy {
  const files = tableFiles(rows, now.toISOString().slice(0, 10));
  return {
    manifest: {
      app: "StudyHub",
      schemaVersion: BACKUP_VERSION,
      snapshotAt: now.toISOString(),
      demo,
      counts: countRows(rows),
      files: files.map((f) => entryOf(f.path, f.text)),
      // Browser JSON copies contain text only. The full CLI export includes binary images.
      missing: wordKeys(rows),
    },
    files: Object.fromEntries(files.map((f) => [f.path, f.text])),
  };
}

export type Source = {
  manifest: unknown;
  // Every path that is present, the manifest itself excluded.
  paths: string[];
  // Streams, because an upload can be large.
  check(path: string): Promise<{ sha256: string; bytes: number }>;
  text(path: string): Promise<string>;
  bytes(path: string): Promise<Uint8Array>;
};
// Reads everything once and compares it before a single row is written anywhere.
export async function verifyBackup(source: Source): Promise<{ manifest: Manifest; rows: Rows }> {
  const parsed = manifestSchema.safeParse(source.manifest);
  if (!parsed.success) throw Error("Manifest không hợp lệ hoặc thuộc phiên bản khác.");
  const manifest = parsed.data;
  const listed = new Set(manifest.files.map((f) => f.path));
  if (listed.size !== manifest.files.length) throw Error("Manifest có đường dẫn lặp.");
  const present = new Set(source.paths);
  for (const { path } of manifest.files)
    if (!present.has(path)) throw Error("Thiếu tệp " + path);
  for (const path of present) if (!listed.has(path)) throw Error("Có tệp ngoài manifest: " + path);
  for (const file of manifest.files) {
    const now = await source.check(file.path);
    if (now.sha256 !== file.sha256 || now.bytes !== file.bytes)
      throw Error("Tệp đã bị đổi: " + file.path);
  }
  const rows: Rows = {};
  for (const [name, count] of Object.entries(manifest.counts) as [Table, number][]) {
    const path = `tables/${name}.json`;
    if (!listed.has(path)) throw Error("Thiếu bảng " + name);
    const list = JSON.parse(await source.text(path));
    if (!Array.isArray(list) || list.length !== count) throw Error("Sai số dòng của bảng " + name);
    rows[name] = list;
  }
  for (const key of storedKeys(rows))
    if (!listed.has("files/" + key) && !manifest.missing.includes(key))
      throw Error("Thiếu tệp đã tải lên " + key);
  return { manifest, rows };
}

// Only into an empty library that already has its one owner. All rows arrive together or none.
export async function restoreTables(
  db: PrismaClient,
  ownerId: string,
  rows: Rows,
): Promise<Manifest["counts"]> {
  await requireEmpty(db, ownerId);
  await db.$transaction(
    async (tx) => {
      await requireEmpty(tx, ownerId);
      for (const name of tables) {
        const list = (rows[name] ?? []).map((row) => {
          const data: Row = {};
          // An empty JSON column is left out: null there would mean the JSON value null.
          for (const [key, value] of Object.entries(row)) if (value !== null) data[key] = value;
          if ("ownerId" in data) data.ownerId = ownerId;
          return data;
        });
        for (let i = 0; i < list.length; i += 200)
          await model(tx, name).createMany({ data: list.slice(i, i + 200) });
        const count = await model(tx, name).count();
        if (count !== list.length) throw Error(`Bảng ${name} có ${count} dòng, cần ${list.length}.`);
      }
    },
    { timeout: 300_000 },
  );
  return countRows(rows);
}
export async function requireEmpty(db: PrismaClient | Prisma.TransactionClient, ownerId: string) {
  const owner = await db.user.findUnique({ where: { id: ownerId } });
  if (!owner || (await db.user.count()) !== 1)
    throw Error("Kho đích cần đúng một tài khoản và STUDY_OWNER_ID trỏ tới tài khoản đó.");
  for (const name of tables)
    if (await model(db, name).count())
      throw Error(`Kho đích đã có dữ liệu trong bảng ${name}. Chỉ khôi phục vào kho trống.`);
}

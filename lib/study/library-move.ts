import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import type { StorageDriver } from "@/lib/storage";
import { readTables, type Rows, type Table } from "./backup";
import { StudyError } from "./logic";

// The older library on the server, on its way to a folder on Windows. Only these seven tables are
// ever read or cleaned here. Accounts and everything named Study* are out of reach of this file.
export const libraryTables = ["Item", "Tag", "ItemTag", "Collection", "CollectionItem", "Note", "Board"] as const satisfies readonly Table[];
type Row = Record<string, unknown>;
type Store = Pick<StorageDriver, "read" | "delete">;
type Client = PrismaClient | Prisma.TransactionClient;

export type SourceItem = {
  digest: string;
  item: Row & { id: string; type: string; title: string; storageKey?: string | null };
  tags: string[];
  notes: Row[];
  board: Row | null;
  collections: { id: string; order: number }[];
};
export type SourceGroup = { digest: string; row: Row & { id: string; name: string } };
export type Library = { items: SourceItem[]; tags: SourceGroup[]; collections: SourceGroup[] };

const sorted = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sorted)
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)]))
      : v;
const digestOf = (v: unknown) => createHash("sha256").update(JSON.stringify(sorted(v))).digest("hex");
// Opening an item or a late look-up of its cover is not a change of what the owner has.
const own = ({ updatedAt, lastOpenedAt, enrichStatus, enrichError, ...rest }: Row) => (void [updatedAt, lastOpenedAt, enrichStatus, enrichError], rest);
const by = (key: string) => (a: Row, b: Row) => (String(a[key]) < String(b[key]) ? -1 : 1);

/** Every item with all that belongs to it, trash included, and a digest that changes when any of it does. */
export function shape(rows: Rows): Library {
  const group = (name: Table) => {
    const map = new Map<unknown, Row[]>();
    for (const row of rows[name] ?? []) map.set(row.itemId, [...(map.get(row.itemId) ?? []), row]);
    return map;
  };
  const [tags, notes, boards, members] = (["ItemTag", "Note", "Board", "CollectionItem"] as const).map(group);
  const items = (rows.Item ?? []).map((row) => {
    const { id } = row;
    const item = {
      item: row as SourceItem["item"],
      tags: (tags.get(id) ?? []).map((t) => String(t.tagId)).sort(),
      notes: (notes.get(id) ?? []).sort(by("id")),
      board: boards.get(id)?.[0] ?? null,
      collections: (members.get(id) ?? []).map((c) => ({ id: String(c.collectionId), order: Number(c.order) })).sort(by("id")),
    };
    return { ...item, digest: digestOf({ ...item, item: own(row) }) };
  });
  const groups = (name: Table) => (rows[name] ?? []).map((row) => ({ digest: digestOf(own(row)), row: row as SourceGroup["row"] })).sort((a, b) => by("id")(a.row, b.row));
  return { items: items.sort((a, b) => by("id")(a.item, b.item)), tags: groups("Tag"), collections: groups("Collection") };
}
// One moment in time for all seven tables.
export const readLibrary = async (db: Pick<PrismaClient, "$transaction">) => shape(await readTables(db, "", libraryTables));

async function readOne(db: Client, id: string): Promise<SourceItem | undefined> {
  const found = await db.item.findUnique({ where: { id }, include: { tags: true, notes: true, board: true, collections: true } });
  if (!found) return undefined;
  const { tags, notes, board, collections, ...item } = found;
  const rows = JSON.parse(JSON.stringify({ Item: [item], ItemTag: tags, Note: notes, Board: board ? [board] : [], CollectionItem: collections }));
  return shape(rows).items[0];
}

const thumbOf = (item: SourceItem["item"]) => (item.storageKey && item.type === "image" ? item.storageKey + ".thumb.webp" : undefined);
async function there(store: Store, key: string) {
  const stream = await store.read(key);
  await stream?.cancel().catch(() => undefined);
  return !!stream;
}
async function hashObject(store: Store, key: string) {
  const stream = await store.read(key);
  if (!stream) return undefined;
  const hash = createHash("sha256");
  let bytes = 0;
  const reader = (stream as ReadableStream<Uint8Array>).getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    hash.update(part.value);
    bytes += part.value.length;
  }
  return { sha256: hash.digest("hex"), bytes };
}

const need = async (db: Client, id: string) => {
  const item = await readOne(db, id);
  if (!item) throw new StudyError("Mục này không còn trên máy chủ.", 404);
  return item;
};
export async function openObject(db: Client, store: Store, id: string) {
  const { item } = await need(db, id);
  const stream = item.storageKey ? await store.read(item.storageKey) : null;
  if (!stream) throw new StudyError("Tệp gốc không còn trên máy chủ.", 410);
  return stream;
}
/** Read again by the server itself, so a fault on the way to Windows cannot confirm itself. */
export async function checkItem(db: Client, store: Store, id: string) {
  const { digest, item } = await need(db, id);
  return { digest, object: item.storageKey ? ((await hashObject(store, item.storageKey)) ?? null) : undefined };
}

export type Part = "gone" | "failed" | "kept";
// Each part on its own, because each can fail on its own. "none" means there never was one.
export type Cleaned = { state: "done" | "partial" | "changed"; object: Part | "none"; thumb: Part | "none"; row: Part };

/**
 * Object, then thumbnail, then the row. The row is the only thing that knows the names of the other two,
 * so it stays until both are seen to be gone, and a second attempt goes on from there.
 */
export async function removeItem(
  db: PrismaClient,
  store: Store,
  id: string,
  allowed: (now: SourceItem) => boolean,
): Promise<Cleaned> {
  const now = await readOne(db, id);
  if (!now) return { state: "done", object: "gone", thumb: "gone", row: "gone" };
  const out: Cleaned = { state: "partial", object: "none", thumb: "none", row: "kept" };
  if (!allowed(now)) return { ...out, state: "changed", object: now.item.storageKey ? "kept" : "none" };
  const drop = async (key: string): Promise<Part> => {
    try {
      await store.delete(key);
      return (await there(store, key)) ? "failed" : "gone";
    } catch (e) {
      console.error("library object", (e as Error)?.name);
      return "failed";
    }
  };
  const key = now.item.storageKey;
  if (key && !(await db.item.count({ where: { storageKey: key, NOT: { id } } }))) {
    out.object = await drop(key);
    const thumb = thumbOf(now.item);
    if (thumb) out.thumb = out.object === "gone" ? await drop(thumb) : "kept";
    if (out.object !== "gone" || out.thumb === "failed") return out;
  }
  try {
    const gone = await db.$transaction(
      async (tx) => {
        const last = await readOne(tx, id);
        if (!last) return true;
        if (last.digest !== now.digest) return false;
        await tx.item.delete({ where: { id } });
        return true;
      },
      { isolationLevel: "Serializable" },
    );
    if (!gone) return { ...out, state: "changed" };
    out.row = (await db.item.count({ where: { id } })) ? "failed" : "gone";
  } catch (e) {
    console.error("library row", (e as { code?: string })?.code ?? (e as Error)?.name);
    out.row = "failed";
  }
  return { ...out, state: out.row === "gone" ? "done" : "partial" };
}

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const base = { owner: z.string().max(100) };
const groups = z.array(z.object({ id: z.string().max(80), digest: hex }).strict()).max(5000);
export const moveInput = z.discriminatedUnion("op", [
  // What Windows has checked: this version of the item, and these bytes.
  z.object({ op: z.literal("clean"), ...base, id: z.string().max(80), digest: hex, sha256: hex.nullable() }).strict(),
  z.object({ op: z.literal("groups"), ...base, tags: groups, collections: groups }).strict(),
]);
export type MoveInput = z.infer<typeof moveInput>;

export async function cleanLibrary(db: PrismaClient, store: Store, input: MoveInput) {
  if (input.op === "clean") {
    const { id, digest, sha256 } = input;
    const now = await readOne(db, id);
    const key = now?.digest === digest && now.item.storageKey;
    const object = key ? await hashObject(store, key) : undefined;
    // An object that is already gone was taken by an earlier attempt, or never came back. Windows has its copy.
    if (object && object.sha256 !== sha256) return { state: "changed", object: "kept", thumb: "kept", row: "kept" } satisfies Cleaned;
    return removeItem(db, store, id, (n) => n.digest === digest);
  }
  // Labels and collections go last, and only those that no item uses any more.
  const kept: string[] = [];
  const clean = async (list: { id: string; digest: string }[], name: "Tag" | "Collection") => {
    for (const { id, digest } of list)
      await db.$transaction(
        async (tx) => {
          const row = name === "Tag" ? await tx.tag.findUnique({ where: { id } }) : await tx.collection.findUnique({ where: { id } });
          if (!row) return;
          const uses = name === "Tag" ? await tx.itemTag.count({ where: { tagId: id } }) : await tx.collectionItem.count({ where: { collectionId: id } });
          if (uses || digestOf(own(JSON.parse(JSON.stringify(row)))) !== digest) return void kept.push(id);
          if (name === "Tag") await tx.tag.delete({ where: { id } });
          else await tx.collection.delete({ where: { id } });
        },
        { isolationLevel: "Serializable" },
      ).catch(() => void kept.push(id));
  };
  await clean(input.tags, "Tag");
  await clean(input.collections, "Collection");
  return { kept };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { liveNotesNewestFirst } from "@/lib/queries";
import { requireRoom } from "@/lib/study/usage";
import { StudyError } from "@/lib/study/logic";
import { nodeColors, nodeTypes } from "@/lib/board";

const id = z.uuid();
export async function readItem(key: string) {
  await requireSession();
  if (!id.safeParse(key).success) return null;
  return getDb().item.findUnique({
    where: { id: key },
    select: {
      description: true, mime: true, storageKey: true, board: true,
      notes: { ...liveNotesNewestFirst, select: { id: true, contentText: true } },
    },
  });
}
const title = z.string().trim().min(1).max(150);
const size = z.number().positive().max(5000).optional();
// Boards saved before the full editor have no type, and stay valid.
const node = z.object({
  id,
  type: z.enum(nodeTypes).optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  width: size,
  height: size,
  data: z.object({
    label: z.string().trim().max(1000),
    color: z.enum(nodeColors).optional(),
    url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2000)]).optional(),
  }),
});
const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("board"), id, title }),
  z.object({ op: z.literal("collection"), id, title }),
  z.object({
    op: z.literal("collection-edit"), id, title,
    description: z.string().trim().max(1000).nullable(),
  }),
  z.object({ op: z.literal("collection-remove"), id, removed: z.boolean() }),
  z.object({ op: z.literal("note-remove"), id, noteId: id, removed: z.boolean() }),
  z.object({ op: z.literal("membership"), id, collection: id, add: z.boolean() }),
  z.object({ op: z.literal("tag"), id, name: z.string().trim().min(1).max(50), add: z.boolean() }),
  z.object({ op: z.literal("note"), id, noteId: id, text: z.string().trim().min(1).max(20000) }),
  z.object({
    op: z.literal("diagram"), id, version: z.iso.datetime(),
    nodes: z.array(node).max(300),
    edges: z.array(z.object({ id: z.string().max(200), source: id, target: id })).max(600),
  }),
]);

// Taking something away must stay possible when the database is full.
const frees = (a: z.output<typeof action>) =>
  "removed" in a ? a.removed : "add" in a && !a.add;

export async function editLibrary(input: z.input<typeof action>): Promise<{
  ok: boolean; error?: string;
  /** Boards only: the version to send with the next save, or that another place saved first. */
  version?: string; conflict?: boolean;
}> {
  const session = await requireSession();
  const parsed = action.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dữ liệu chưa hợp lệ. Kiểm tra lại nội dung." };
  const data = parsed.data;
  const db = getDb();
  try {
    if (!frees(data)) await requireRoom({ demo: false, owner: session.user.id }, "db");
    let version: string | undefined;
    const { id } = data;
    if (data.op === "collection") {
      await db.collection.create({ data: { id, name: data.title } });
    } else if (data.op === "board") {
      await db.item.create({
        data: { id, type: "board", title: data.title, board: { create: { id: crypto.randomUUID() } } },
      });
    } else if (data.op === "collection-edit") {
      await db.collection.update({
        where: { id, deletedAt: null },
        data: { name: data.title, description: data.description || null },
      });
    } else if (data.op === "collection-remove") {
      await db.collection.update({
        where: { id },
        data: { deletedAt: data.removed ? new Date() : null },
      });
    } else {
      await db.item.findUniqueOrThrow({ where: { id } });
      if (data.op === "membership") {
        const ref = { collectionId: data.collection, itemId: id };
        await db.collection.findUniqueOrThrow({ where: { id: data.collection } });
        if (data.add)
          await db.collectionItem.upsert({ where: { collectionId_itemId: ref }, create: ref, update: {} });
        else await db.collectionItem.deleteMany({ where: ref });
      } else if (data.op === "tag") {
        if (data.add) {
          const tag = await db.tag.upsert({
            where: { name: data.name }, create: { id: crypto.randomUUID(), name: data.name, color: "#0e6b57" },
            update: { deletedAt: null },
          });
          const ref = { itemId: id, tagId: tag.id };
          await db.itemTag.upsert({ where: { itemId_tagId: ref }, create: ref, update: {} });
        } else await db.itemTag.deleteMany({ where: { itemId: id, tag: { name: data.name } } });
      } else if (data.op === "note-remove") {
        await db.note.update({
          where: { id: data.noteId, itemId: id },
          data: { deletedAt: data.removed ? new Date() : null },
        });
      } else if (data.op === "note") {
        const note = {
          contentText: data.text,
          content: {
            type: "doc",
            content: data.text.split("\n").map((text) => ({
              type: "paragraph", content: text ? [{ type: "text", text }] : [],
            })),
          },
        };
        await db.note.upsert({
          where: { id: data.noteId, itemId: id, deletedAt: null },
          create: { id: data.noteId, itemId: id, ...note }, update: note,
        });
      } else {
        const ids = new Set(data.nodes.map((n) => n.id));
        if (ids.size !== data.nodes.length || data.edges.some((e) => !ids.has(e.source) || !ids.has(e.target)))
          return { ok: false, error: "Đường nối không hợp lệ." };
        const [saved] = await db.board.updateManyAndReturn({
          where: { itemId: id, updatedAt: new Date(data.version) },
          data: { nodes: data.nodes, edges: data.edges },
          select: { updatedAt: true },
        });
        if (!saved) return { ok: false, conflict: true, error: "Canvas đã đổi ở nơi khác. Hãy tải lại." };
        version = saved.updatedAt.toISOString();
      }
    }
    revalidatePath("/", "layout");
    return { ok: true, version };
  } catch (e) {
    return { ok: false, error: e instanceof StudyError ? e.message : "Chưa lưu được. Hãy tải lại và thử lại." };
  }
}

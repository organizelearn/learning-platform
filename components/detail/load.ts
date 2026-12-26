import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { detectVideo, parseUrl } from "@/lib/detect";
import { itemCardInclude, itemDetailInclude } from "@/lib/queries";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { toCard } from "../items/card";

const valid = (id: string) => z.uuid().safeParse(id).success;

/** One live item for its own page. Anything missing, deleted or of another kind is a 404. */
export async function loadItem(id: string, types: ItemType[]) {
  if (!valid(id)) notFound();
  const db = getDb();
  const [item, collections] = await Promise.all([
    db.item.findUnique({ where: { id }, include: itemDetailInclude }),
    db.collection.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!item || item.deletedAt !== null || !types.includes(item.type)) notFound();
  const link = item.url && /^https?:\/\//i.test(item.url) ? item.url : null;
  const parsed = link ? parseUrl(link) : null;
  return {
    collections,
    item: {
      id, type: item.type, title: item.title, description: item.description, favorite: item.favorite,
      link, mime: item.mime, size: item.size, thumbnailUrl: item.thumbnailUrl,
      // Files are only ever read through the route that checks the session.
      file: item.storageKey ? "/api/files/" + id : null,
      video: item.type === "video" && parsed ? detectVideo(parsed) : null,
      progressCurrent: item.progressCurrent, progressTotal: item.progressTotal,
      createdAt: item.createdAt.toISOString(),
      tags: item.tags.map((t) => t.tag.name),
      groups: item.collections.map((c) => c.collectionId),
      notes: item.notes.map((n) => ({ id: n.id, text: n.contentText, createdAt: n.createdAt.toISOString() })),
      board: item.board && {
        nodes: item.board.nodes, edges: item.board.edges, updatedAt: item.board.updatedAt.toISOString(),
      },
    },
  };
}
export type DetailData = Awaited<ReturnType<typeof loadItem>>;
export type DetailItem = DetailData["item"];

export async function loadCollection(id: string) {
  if (!valid(id)) notFound();
  const found = await getDb().collection.findUnique({
    where: { id },
    include: {
      items: {
        where: { item: { deletedAt: null } },
        include: { item: { include: itemCardInclude } },
      },
    },
  });
  if (!found || found.deletedAt !== null) notFound();
  return {
    id, name: found.name, description: found.description,
    items: found.items.map(({ item }) => toCard({ ...item, tags: item.tags.map((t) => t.tag.name) })),
  };
}
export type CollectionData = Awaited<ReturnType<typeof loadCollection>>;

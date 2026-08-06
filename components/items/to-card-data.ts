import type { Item, ItemTag, Tag } from "@/lib/generated/prisma/client";
import type { ItemCardData } from "./item-card";

type RawItem = Item & {
  tags: (ItemTag & { tag: Tag })[];
  _count: { notes: number };
};

/** Maps a Prisma item row (with tags + _count) to the flat shape ItemCard expects. */
export function toCardData(item: RawItem): ItemCardData {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    favorite: item.favorite,
    enrichStatus: item.enrichStatus,
    progressCurrent: item.progressCurrent,
    progressTotal: item.progressTotal,
    noteCount: item._count.notes,
    tags: item.tags.map((t) => ({
      id: t.tagId,
      name: t.tag.name,
      color: t.tag.color,
    })),
  };
}

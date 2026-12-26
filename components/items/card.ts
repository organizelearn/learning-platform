import type { ItemType } from "@/lib/generated/prisma/enums";

export type Card = {
  id: string; title: string; type: ItemType; tags: string[];
  thumb: string | null; percent: number | null;
};

export const percentOf = (item: { progressCurrent: number | null; progressTotal: number | null }) =>
  item.progressTotal && item.progressCurrent !== null
    ? Math.min(100, Math.round((100 * item.progressCurrent) / item.progressTotal)) : null;

/** An uploaded picture is read through the private file route, never from storage directly. */
export const thumbOf = (item: { id: string; type: ItemType; storageKey: string | null; thumbnailUrl: string | null }) =>
  item.type === "image" && item.storageKey ? "/api/files/" + item.id + "?thumb" : item.thumbnailUrl;

export const toCard = (item: Parameters<typeof percentOf>[0] & Parameters<typeof thumbOf>[0] & {
  title: string; tags: string[];
}): Card => ({
  id: item.id, title: item.title, type: item.type, tags: item.tags,
  thumb: thumbOf(item), percent: percentOf(item),
});

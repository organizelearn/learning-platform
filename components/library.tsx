import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth-guard";
import { isDemo } from "@/lib/study/access";
import { getDbUnfiltered } from "@/lib/db";
import { liveCollections, liveTags } from "@/lib/queries";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { percentOf, thumbOf } from "./items/card";
import { Shelf } from "./shelf";

export type Section = ItemType | "home" | "trash" | "collections";

/** First line of every library page. The demo has no library, everyone else needs the owner's session. */
export async function requireLibrary() {
  if (isDemo((await headers()).get("host"))) redirect("/hoc");
  return requireSession();
}

async function load(section: Section, tag?: string) {
  await requireLibrary();
  const db = getDbUnfiltered();
  const [rows, collections] = await Promise.all([
    db.item.findMany({
      where: {
        deletedAt: section === "trash" ? { not: null } : null,
        ...(section === "home" || section === "trash" || section === "collections" ? {} : { type: section }),
        ...(tag ? { tags: { some: { tag: { name: tag, deletedAt: null } } } } : {}),
      },
      orderBy: section === "trash" ? { deletedAt: "desc" } : [
        { lastOpenedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" },
      ],
      select: {
        id: true, title: true, type: true, favorite: true, size: true, url: true,
        progressCurrent: true, progressTotal: true, updatedAt: true, enrichStatus: true,
        storageKey: true, thumbnailUrl: true,
        tags: liveTags, collections: liveCollections,
        _count: { select: { notes: { where: { deletedAt: null } } } },
      },
    }),
    db.collection.findMany({
      where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true },
    }),
  ]);
  return {
    collections,
    items: rows.map(({ tags, collections, storageKey, ...item }) => ({
      ...item,
      thumb: thumbOf({ ...item, storageKey }),
      percent: percentOf(item),
      tags: tags.map((t) => t.tag.name),
      groups: collections.map((c) => c.collectionId),
    })),
  };
}

export type ShelfData = Awaited<ReturnType<typeof load>>;

// No <Suspense> here: with one, the list at times stayed as it was after a change and router.refresh().
export async function Library({ section, tag }: { section: Section; tag?: string }) {
  return <Shelf section={section} tag={tag} {...await load(section, tag)} />;
}

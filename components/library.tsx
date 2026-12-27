import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth-guard";
import { isDemo } from "@/lib/study/access";
import { getDbUnfiltered } from "@/lib/db";
import { liveCollections, liveTags } from "@/lib/queries";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { percentOf, thumbOf } from "./items/card";
import { Shelf } from "./shelf";
import { Skeleton } from "./ui/skeleton";

export type Section = ItemType | "home" | "trash" | "collections";

/** First line of every library page. The demo has no library, everyone else needs the owner's session. */
export async function requireLibrary() {
  if (isDemo((await headers()).get("host"))) redirect("/hoc");
  return requireSession();
}

async function load(section: Section, tag?: string) {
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

async function Loaded({ section, tag }: { section: Section; tag?: string }) {
  return <Shelf section={section} tag={tag} {...await load(section, tag)} />;
}
function Waiting() {
  return (
    <div role="status" aria-label="Đang mở thư viện" className="mx-auto grid max-w-6xl gap-5 px-5 py-8">
      <Skeleton className="h-9 w-52" />
      <Skeleton className="h-11" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
      </div>
    </div>
  );
}

export async function Library({ section, tag }: { section: Section; tag?: string }) {
  // Before the placeholder: a loading.tsx would send it first and turn the way to sign-in into a page with status 200.
  await requireLibrary();
  return <Suspense fallback={<Waiting />}><Loaded section={section} tag={tag} /></Suspense>;
}

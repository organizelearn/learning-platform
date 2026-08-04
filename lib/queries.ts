import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * Prisma query extensions do not intercept nested reads, so `include` clauses
 * must carry the soft-delete filter themselves. These fragments are the only
 * sanctioned way to include relations -- inlining `{ notes: true }` anywhere
 * would silently surface deleted rows.
 */

export const liveNotes = {
  where: { deletedAt: null },
  orderBy: { createdAt: "asc" },
} satisfies Prisma.Item$notesArgs;

export const liveNotesNewestFirst = {
  where: { deletedAt: null },
  orderBy: { createdAt: "desc" },
} satisfies Prisma.Item$notesArgs;

export const liveTags = {
  where: { tag: { deletedAt: null } },
  include: { tag: true },
} satisfies Prisma.Item$tagsArgs;

export const liveCollections = {
  where: { collection: { deletedAt: null } },
  include: { collection: true },
} satisfies Prisma.Item$collectionsArgs;

/** The relation set every item card and list row needs. */
export const itemCardInclude = {
  tags: liveTags,
  _count: { select: { notes: { where: { deletedAt: null } } } },
} satisfies Prisma.ItemInclude;

/** Everything a detail page needs in one round trip. */
export const itemDetailInclude = {
  tags: liveTags,
  notes: liveNotesNewestFirst,
  collections: liveCollections,
  board: true,
} satisfies Prisma.ItemInclude;

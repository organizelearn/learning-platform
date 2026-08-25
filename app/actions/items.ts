"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb, getDbUnfiltered } from "@/lib/db";
import { detectFromText, provisionalTitle, typeForMime } from "@/lib/detect";
import { enrichItem } from "@/lib/enrich";
import { storage, storageKeyFor } from "@/lib/storage";
import type { ItemType } from "@/lib/generated/prisma/enums";

const ROUTE_FOR: Record<ItemType, string> = {
  document: "/tai-lieu",
  video: "/video",
  image: "/hinh-anh",
  book: "/sach",
  note: "/ghi-chu",
  board: "/canvas",
};

function revalidateFor(type: ItemType) {
  revalidatePath("/");
  revalidatePath(ROUTE_FOR[type]);
}

export type CreateResult =
  | { ok: true; id: string; type: ItemType; href: string }
  | { ok: false; error: string };

const uuid = z.string().uuid();

/**
 * Quick-add from a single text box. The id comes from the client (UUIDv7), which
 * is what makes the optimistic card and the real row the same record, and makes a
 * retried submit idempotent instead of creating a duplicate.
 */
export async function createFromText(raw: {
  id: string;
  text: string;
}): Promise<CreateResult> {
  await requireSession();

  const parsed = z.object({ id: uuid, text: z.string().min(1).max(20_000) }).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Nội dung không hợp lệ. Dán một liên kết hoặc gõ ghi chú." };
  }
  const { id, text } = parsed.data;
  const detected = detectFromText(text);
  const db = getDb();

  const needsEnrich = detected.kind !== "text";

  try {
    await db.item.upsert({
      where: { id },
      update: {}, // same id resubmitted -> return the existing row, never a second one
      create: {
        id,
        type: detected.type,
        title: provisionalTitle(detected),
        url: detected.kind === "text" ? null : "url" in detected ? detected.url : null,
        enrichStatus: needsEnrich ? "pending" : "done",
        meta: detected.kind === "isbn" ? { isbn: detected.isbn } : {},
        ...(detected.kind === "text"
          ? {
              notes: {
                create: {
                  id: crypto.randomUUID(),
                  content: {
                    type: "doc",
                    content: text.split("\n").map((line) => ({
                      type: "paragraph",
                      content: line ? [{ type: "text", text: line }] : [],
                    })),
                  },
                  contentText: text,
                },
              },
            }
          : {}),
      },
    });
  } catch (error) {
    console.error("createFromText database error:", error);
    return { ok: false, error: "Không lưu được. Thử lại sau vài giây." };
  }

  if (needsEnrich) {
    // Response is already on its way out; metadata lands a moment later and the
    // client polls for it.
    after(() => enrichItem(id));
  }

  revalidateFor(detected.type);
  return { ok: true, id, type: detected.type, href: `${ROUTE_FOR[detected.type]}/${id}` };
}

const fileSpec = z.object({
  id: uuid,
  filename: z.string().min(1).max(400),
  mime: z.string().min(1).max(200),
  size: z.number().int().positive().max(2 * 1024 * 1024 * 1024),
});

export type PreparedUpload = { id: string; type: ItemType; storageKey: string };

/**
 * Creates the rows for a batch of dropped files in one call, then the client asks
 * /api/upload/presign for targets and PUTs them in parallel. Batching keeps this
 * to a single serialized action no matter how many files were dropped.
 */
export async function createUploadItems(
  files: unknown
): Promise<{ ok: true; items: PreparedUpload[] } | { ok: false; error: string }> {
  await requireSession();

  const parsed = z.array(fileSpec).min(1).max(50).safeParse(files);
  if (!parsed.success) return { ok: false, error: "Danh sách tệp không hợp lệ." };

  const db = getDb();
  const items: PreparedUpload[] = [];

  for (const f of parsed.data) {
    const type = typeForMime(f.mime, f.filename);
    const storageKey = storageKeyFor(f.id, f.filename);

    await db.item.upsert({
      where: { id: f.id },
      update: {},
      create: {
        id: f.id,
        type,
        title: f.filename.replace(/\.[^.]+$/, "").slice(0, 200) || f.filename,
        storageKey,
        mime: f.mime,
        size: f.size,
        // Images get dimensions and a thumbnail; other uploads have nothing to fetch.
        enrichStatus: type === "image" ? "pending" : "done",
      },
    });

    items.push({ id: f.id, type, storageKey });
  }

  revalidatePath("/");
  for (const t of new Set(parsed.data.map((f) => typeForMime(f.mime, f.filename)))) {
    revalidatePath(ROUTE_FOR[t]);
  }

  return { ok: true, items };
}

/** Called once after all PUTs land, so enrichment only starts on real bytes. */
export async function finalizeUploads(ids: unknown): Promise<{ ok: boolean }> {
  await requireSession();

  const parsed = z.array(uuid).min(1).max(50).safeParse(ids);
  if (!parsed.success) return { ok: false };

  const db = getDb();
  const items = await db.item.findMany({
    where: { id: { in: parsed.data }, enrichStatus: "pending" },
    select: { id: true },
  });

  after(async () => {
    for (const it of items) await enrichItem(it.id);
  });

  revalidatePath("/");
  return { ok: true };
}

export async function softDeleteItem(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const item = await getDb().item.findUnique({ where: { id }, select: { type: true } });
  if (!item) return { ok: false };

  await getDb().item.update({ where: { id }, data: { deletedAt: new Date() } });
  revalidateFor(item.type);
  revalidatePath("/thung-rac");
  return { ok: true };
}

/**
 * Undo. Tags, notes and collection membership are untouched by soft delete, so
 * clearing the timestamp restores the item exactly as it was.
 */
export async function restoreItem(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const db = getDbUnfiltered();
  const item = await db.item.findUnique({ where: { id }, select: { type: true } });
  if (!item) return { ok: false };

  await db.item.update({ where: { id }, data: { deletedAt: null } });
  revalidateFor(item.type);
  revalidatePath("/thung-rac");
  return { ok: true };
}

import type { Prisma } from "@/lib/generated/prisma/client";

/** Permanent, and the one destructive action that does ask first (rule 5). */
export async function purgeItem(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const db = getDbUnfiltered();
  const item = await db.item.findUnique({
    where: { id },
    select: { storageKey: true, meta: true, type: true },
  });
  if (!item) return { ok: false };

  const thumbKey = (item.meta as Record<string, unknown> | null)?.thumbKey;
  const storageKeys = [item.storageKey, typeof thumbKey === "string" ? thumbKey : null].filter(
    (k): k is string => Boolean(k)
  );

  // Delete DB record first to prevent orphan/inconsistent DB state if database fails
  await db.item.delete({ where: { id } });

  // Now clean up storage asynchronously
  const store = storage();
  for (const key of storageKeys) {
    await store.delete(key).catch((err) => {
      console.error(`Failed to delete storage key ${key}:`, err);
    });
  }

  revalidatePath("/thung-rac");
  revalidateFor(item.type);
  return { ok: true };
}

const patchSpec = z.object({
  title: z.string().min(1).max(400).optional(),
  description: z.string().max(5000).nullable().optional(),
  favorite: z.boolean().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

/** Inline edits autosave through here; there is no Save button (rule 4). */
export async function updateItem(
  id: string,
  patch: unknown
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Mục không tồn tại." };

  const parsed = patchSpec.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." };

  const db = getDb();
  const existing = await db.item.findUnique({
    where: { id },
    select: { type: true, meta: true },
  });
  if (!existing) return { ok: false, error: "Mục này đã bị xoá." };

  const { meta, ...rest } = parsed.data;
  const mergedMeta = meta
    ? ({ ...((existing.meta ?? {}) as Record<string, unknown>), ...meta } as Prisma.InputJsonValue)
    : undefined;

  await db.item.update({
    where: { id },
    data: {
      ...rest,
      ...(mergedMeta !== undefined ? { meta: mergedMeta } : {}),
    },
  });

  revalidateFor(existing.type);
  return { ok: true };
}

export async function retryEnrich(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  await getDb().item.update({
    where: { id },
    data: { enrichStatus: "pending", enrichError: null },
  });
  after(() => enrichItem(id));
  revalidatePath("/");
  return { ok: true };
}

/** Updates reading / watching progress. Unit is pages for document/book, seconds for video. */
export async function updateProgress(
  id: string,
  current: number
): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const db = getDb();
  const item = await db.item.findUnique({ where: { id }, select: { type: true } });
  if (!item) return { ok: false };

  await db.item.update({
    where: { id },
    data: { progressCurrent: Math.max(0, Math.round(current)), lastOpenedAt: new Date() },
  });
  revalidatePath("/");
  return { ok: true };
}

/**
 * Updates the total page/duration count for a book or document.
 * Called from the book detail page when the user edits the total page count.
 */
export async function updateProgressTotal(
  id: string,
  total: number
): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const db = getDb();
  const item = await db.item.findUnique({ where: { id }, select: { type: true } });
  if (!item) return { ok: false };

  await db.item.update({
    where: { id },
    data: { progressTotal: Math.max(1, Math.round(total)), lastOpenedAt: new Date() },
  });
  revalidatePath("/");
  return { ok: true };
}

/** Creates a blank canvas board and redirects to its editor. */
export async function createBoardAction(): Promise<void> {
  await requireSession();
  const { redirect } = await import("next/navigation");

  const { newId } = await import("@/lib/ids");
  const itemId = newId();
  const boardId = newId();

  const db = getDb();
  await db.item.create({
    data: {
      id: itemId,
      type: "board",
      title: "Canvas mới",
      board: {
        create: { id: boardId, nodes: [], edges: [] },
      },
    },
  });

  revalidatePath("/canvas");
  redirect(`/canvas/${itemId}`);
}

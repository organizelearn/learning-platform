"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb, getDbUnfiltered } from "@/lib/db";
import { detectFromText, provisionalTitle, typeForMime } from "@/lib/detect";
import { enrichItem } from "@/lib/enrich";
import { storage, storageKeyFor } from "@/lib/storage";
import { removeItem } from "@/lib/study/library-move";
import { StudyError } from "@/lib/study/logic";
import { requireRoom, type Service } from "@/lib/study/usage";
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

/** Why nothing more may be written, or undefined. Deleting stays possible. */
async function noRoom(service: Service) {
  try {
    await requireRoom({ demo: false, owner: (await requireSession()).user.id }, service);
  } catch (e) {
    if (e instanceof StudyError) return e.message;
    throw e;
  }
}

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

  const parsed = z.object({ id: uuid, text: z.string().trim().min(1).max(20_000) }).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Nội dung không hợp lệ. Dán một liên kết hoặc gõ ghi chú." };
  }
  const { id, text } = parsed.data;
  const detected = detectFromText(text);
  const db = getDb();

  const needsEnrich = detected.kind !== "text";
  const full = await noRoom("db");
  if (full) return { ok: false, error: full };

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
  } catch {
    return { ok: false, error: "Không lưu được. Thử lại sau vài giây." };
  }

  if (needsEnrich) {
    // Response is already on its way out; metadata lands a moment later and the
    // client polls for it.
    after(() => enrichItem(id));
  }

  revalidateFor(detected.type);
  return { ok: true, id, type: detected.type, href: ROUTE_FOR[detected.type] };
}

const fileSpec = z.object({
  id: uuid,
  filename: z.string().min(1).max(400),
  mime: z.string().regex(/^[\w.+-]+\/[\w.+-]+$/).max(200),
  size: z.number().int().positive().max(2 ** 31 - 1),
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
  if (process.env.STORAGE_DRIVER === "vercel-blob" || process.env.VERCEL === "1")
    return { ok: false, error: "Hãy lưu tài liệu trong Kho tài liệu máy trên Windows." };

  const parsed = z.array(fileSpec).min(1).max(50).safeParse(files);
  if (!parsed.success) return { ok: false, error: "Danh sách tệp không hợp lệ." };
  const full = (await noRoom("db")) ?? (await noRoom("files"));
  if (full) return { ok: false, error: full };

  const items: PreparedUpload[] = [];

  const accepted = await getDbUnfiltered().$transaction(async (db) => {
    // Count reservations and trash as well as files already uploaded.
    const total = (await db.item.aggregate({ _sum: { size: true } }))._sum.size ?? 0;
    const limit = Number(process.env.STUDY_FILES_LIMIT_MB) * 1024 * 1024;
    const files = parsed.data;
    const existing = await db.item.findMany({ where: { id: { in: files.map((f) => f.id) } } });
    const extra = files.reduce((sum, f) => sum + (existing.some((it) => it.id === f.id) ? 0 : f.size), 0);
    if (!(total + extra < limit * 0.95)) return false;
    for (const f of files) {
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
          enrichStatus: type === "image" ? "pending" : "done",
        },
      });

      items.push({ id: f.id, type, storageKey });
    }
    return true;
  }, { isolationLevel: "Serializable" });
  if (!accepted) return { ok: false, error: "Không đủ dung lượng cho các tệp này." };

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

/** Permanent, and the one destructive action that does ask first (rule 5). */
export async function purgeItem(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  const db = getDbUnfiltered();
  const item = await db.item.findUnique({
    where: { id },
    select: { type: true, deletedAt: true },
  });
  // Only what is already in the trash can be removed for good.
  if (!item?.deletedAt) return { ok: false };

  // The file first. When that fails the item stays in the trash, so nothing is left behind unseen.
  const { state } = await removeItem(db, storage(), id, (now) => now.item.deletedAt === item.deletedAt!.toISOString());
  revalidatePath("/thung-rac");
  revalidateFor(item.type);
  return state === "done" ? { ok: true } : { ok: false, error: "Chưa xóa được tệp trên máy chủ. Mục vẫn nằm trong thùng rác, hãy thử lại." };
}

const patchSpec = z.object({
  title: z.string().min(1).max(400).optional(),
  description: z.string().max(5000).nullable().optional(),
  favorite: z.boolean().optional(),
  meta: z.record(z.string(), z.json()).refine((v) => !("thumbKey" in v)).optional(),
  progressCurrent: z.number().int().min(0).max(2147483647).nullable().optional(),
  progressTotal: z.number().int().positive().max(2147483647).nullable().optional(),
});

/** Library details, progress and favorite edits. */
export async function updateItem(
  id: string,
  patch: unknown
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Mục không tồn tại." };

  const parsed = patchSpec.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." };
  const full = await noRoom("db");
  if (full) return { ok: false, error: full };

  const db = getDb();
  const existing = await db.item.findUnique({
    where: { id },
    select: { type: true, meta: true },
  });
  if (!existing) return { ok: false, error: "Mục này đã bị xoá." };

  const { meta, ...rest } = parsed.data;
  const { progressCurrent, progressTotal } = rest;
  if (progressCurrent && progressTotal && progressCurrent > progressTotal)
    return { ok: false, error: "Tiến độ vượt quá tổng." };
  await db.item.update({
    where: { id },
    data: {
      ...rest,
      ...(meta ? { meta: { ...(typeof existing.meta === "object" && !Array.isArray(existing.meta) ? existing.meta : {}), ...meta } } : {}),
      ...(progressCurrent !== undefined ? { lastOpenedAt: new Date() } : {}),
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

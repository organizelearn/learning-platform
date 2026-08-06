"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/ids";

const noteContentSchema = z.string().min(1).max(50_000);

/**
 * Creates a plain-text note attached to an item.
 * The content is wrapped in a minimal Tiptap ProseMirror doc so it renders
 * correctly wherever the rich editor is used.
 */
export async function createNote(
  itemId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();

  const parsedId = z.string().uuid().safeParse(itemId);
  const parsedText = noteContentSchema.safeParse(text);
  if (!parsedId.success || !parsedText.success) {
    return { ok: false, error: "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  const item = await db.item.findUnique({
    where: { id: itemId },
    select: { id: true },
  });
  if (!item) return { ok: false, error: "Mục không tồn tại." };

  const clean = parsedText.data.trim();
  await db.note.create({
    data: {
      id: newId(),
      itemId,
      contentText: clean,
      content: {
        type: "doc",
        content: clean.split("\n").map((line) => ({
          type: "paragraph",
          content: line ? [{ type: "text", text: line }] : [],
        })),
      },
    },
  });

  revalidatePath(`/tai-lieu/${itemId}`);
  revalidatePath(`/video/${itemId}`);
  revalidatePath(`/sach/${itemId}`);
  return { ok: true };
}

/**
 * Soft-deletes a note.
 */
export async function deleteNote(
  noteId: string
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();

  if (!z.string().uuid().safeParse(noteId).success) {
    return { ok: false, error: "ID không hợp lệ." };
  }

  const db = getDb();
  const note = await db.note.findUnique({
    where: { id: noteId },
    select: { itemId: true },
  });
  if (!note) return { ok: false, error: "Ghi chú không tồn tại." };

  await db.note.update({ where: { id: noteId }, data: { deletedAt: new Date() } });

  revalidatePath(`/tai-lieu/${note.itemId}`);
  revalidatePath(`/video/${note.itemId}`);
  revalidatePath(`/sach/${note.itemId}`);
  return { ok: true };
}

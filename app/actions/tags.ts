"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/ids";

const uuid = z.string().uuid();

export async function addTagToItem(itemId: string, name: string): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (!uuid.safeParse(itemId).success) return { ok: false, error: "ID mục không hợp lệ." };

  const tagName = name.trim().slice(0, 50);
  if (!tagName) return { ok: false, error: "Tên thẻ không được để trống." };

  const db = getDb();

  // Find or create tag
  let tag = await db.tag.findFirst({
    where: { name: { equals: tagName, mode: "insensitive" } },
  });

  if (!tag) {
    // Generate a random color from a predefined palette
    const colors = ["#ef4444", "#f97316", "#f59e0b", "#84cc16", "#22c55e", "#06b6d4", "#3b82f6", "#6366f1", "#a855f7", "#ec4899"];
    const color = colors[Math.floor(Math.random() * colors.length)];
    tag = await db.tag.create({
      data: {
        id: newId(),
        name: tagName,
        color,
      },
    });
  }

  // Link to item
  try {
    await db.itemTag.upsert({
      where: { itemId_tagId: { itemId, tagId: tag.id } },
      create: { itemId, tagId: tag.id },
      update: {}, // Already linked
    });
  } catch {
    return { ok: false, error: "Không thể thêm thẻ." };
  }

  revalidatePath("/");
  return { ok: true };
}

export async function removeTagFromItem(itemId: string, tagId: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(itemId).success || !uuid.safeParse(tagId).success) return { ok: false };

  try {
    await getDb().itemTag.delete({
      where: { itemId_tagId: { itemId, tagId } },
    });
  } catch {
    return { ok: false };
  }

  revalidatePath("/");
  return { ok: true };
}

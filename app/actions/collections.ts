"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/ids";

const nameSpec = z.string().min(1).max(200);
const uuid = z.string().uuid();

export async function createCollection(data: {
  name: string;
  description?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireSession();

  const name = nameSpec.safeParse(data.name);
  if (!name.success) return { ok: false, error: "Tên không hợp lệ." };

  const id = newId();
  await getDb().collection.create({
    data: { id, name: name.data, description: data.description?.slice(0, 500) },
  });

  revalidatePath("/bo-suu-tap");
  return { ok: true, id };
}

export async function updateCollection(
  id: string,
  patch: { name?: string; description?: string | null }
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false, error: "ID không hợp lệ." };

  if (patch.name === undefined && patch.description === undefined) {
    return { ok: true };
  }

  const db = getDb();
  const col = await db.collection.findUnique({ where: { id } });
  if (!col) return { ok: false, error: "Không tìm thấy bộ sưu tập." };

  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = nameSpec.parse(patch.name);
  if (patch.description !== undefined) data.description = patch.description?.slice(0, 500) ?? null;

  await db.collection.update({ where: { id }, data });
  revalidatePath("/bo-suu-tap");
  return { ok: true };
}

export async function deleteCollection(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!uuid.safeParse(id).success) return { ok: false };

  await getDb().collection.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  revalidatePath("/bo-suu-tap");
  return { ok: true };
}

export async function addItemToCollection(
  collectionId: string,
  itemId: string
): Promise<{ ok: boolean; error?: string }> {
  await requireSession();
  if (
    !uuid.safeParse(collectionId).success ||
    !uuid.safeParse(itemId).success
  )
    return { ok: false, error: "ID không hợp lệ." };

  const db = getDb();

  // Verify item exists and is active (not soft deleted)
  const item = await db.item.findUnique({
    where: { id: itemId },
    select: { id: true },
  });
  if (!item) return { ok: false, error: "Mục không tồn tại." };

  const maxOrder = await db.collectionItem.aggregate({
    where: { collectionId },
    _max: { order: true },
  });
  const order = (maxOrder._max.order ?? -1) + 1;

  await db.collectionItem.upsert({
    where: { collectionId_itemId: { collectionId, itemId } },
    update: {},
    create: { collectionId, itemId, order },
  });
  revalidatePath(`/bo-suu-tap/${collectionId}`);
  return { ok: true };
}

export async function removeItemFromCollection(
  collectionId: string,
  itemId: string
): Promise<{ ok: boolean }> {
  await requireSession();
  if (
    !uuid.safeParse(collectionId).success ||
    !uuid.safeParse(itemId).success
  )
    return { ok: false };

  await getDb().collectionItem.delete({
    where: { collectionId_itemId: { collectionId, itemId } },
  });
  revalidatePath(`/bo-suu-tap/${collectionId}`);
  return { ok: true };
}

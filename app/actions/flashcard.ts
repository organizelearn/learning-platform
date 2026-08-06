"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/ids";

const deckSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

const cardSchema = z.object({
  front: z.string().min(1).max(1000),
  back: z.string().min(1).max(1000),
});

export async function createDeck(formData: FormData) {
  await requireSession();
  
  const parsed = deckSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
  });
  
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  const id = newId();
  
  await db.deck.create({
    data: {
      id,
      name: parsed.data.name,
      description: parsed.data.description,
    },
  });

  revalidatePath("/flashcard");
  return { ok: true, id };
}

export async function createCard(deckId: string, formData: FormData) {
  await requireSession();
  
  const parsed = cardSchema.safeParse({
    front: formData.get("front"),
    back: formData.get("back"),
  });
  
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu không hợp lệ." };
  }

  const db = getDb();
  
  await db.flashCard.create({
    data: {
      id: newId(),
      deckId,
      front: parsed.data.front,
      back: parsed.data.back,
    },
  });

  revalidatePath(`/flashcard/${deckId}`);
  return { ok: true };
}

export async function deleteCard(cardId: string, deckId: string) {
  await requireSession();
  
  const db = getDb();
  await db.flashCard.delete({
    where: { id: cardId }
  });

  revalidatePath(`/flashcard/${deckId}`);
  return { ok: true };
}

/**
 * SM-2 Algorithm Implementation
 * Quality: 0 (Blackout) to 5 (Perfect)
 */
export async function reviewCard(cardId: string, quality: number) {
  await requireSession();
  
  if (quality < 0 || quality > 5) {
    return { ok: false, error: "Đánh giá không hợp lệ (0-5)." };
  }

  const db = getDb();
  const card = await db.flashCard.findUnique({
    where: { id: cardId }
  });
  
  if (!card) return { ok: false, error: "Thẻ không tồn tại." };

  let easeFactor = card.easeFactor;
  let interval = card.interval;
  let repetitions = card.repetitions;

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  } else {
    // Incorrect response
    repetitions = 0;
    interval = 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);

  await db.flashCard.update({
    where: { id: cardId },
    data: {
      easeFactor,
      interval,
      repetitions,
      nextReviewAt,
    },
  });

  revalidatePath(`/flashcard/${card.deckId}`);
  revalidatePath(`/flashcard/${card.deckId}/hoc`);
  return { ok: true };
}

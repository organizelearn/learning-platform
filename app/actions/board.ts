"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";

const nodeSchema = z.object({
  id: z.string(),
  type: z.string().optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  data: z.record(z.string(), z.unknown()),
  width: z.number().optional(),
  height: z.number().optional(),
  selected: z.boolean().optional(),
  dragging: z.boolean().optional(),
  style: z.record(z.string(), z.unknown()).optional(),
});

const edgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  type: z.string().optional(),
  label: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  style: z.record(z.string(), z.unknown()).optional(),
  animated: z.boolean().optional(),
  markerEnd: z.unknown().optional(),
  markerStart: z.unknown().optional(),
});

const boardSpec = z.object({
  itemId: z.string().uuid(),
  nodes: z.array(nodeSchema).max(500),
  edges: z.array(edgeSchema).max(2000),
});

import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * Persists the full canvas state (nodes + edges) for a board item.
 * Autosaved by the canvas editor after a debounce.
 */
export async function saveBoardData(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  await requireSession();

  const parsed = boardSpec.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu canvas không hợp lệ." };
  }

  const { itemId, nodes, edges } = parsed.data;

  const db = getDb();
  const board = await db.board.findUnique({
    where: { itemId },
    select: { id: true },
  });

  if (!board) {
    return { ok: false, error: "Canvas không tồn tại." };
  }

  await db.board.update({
    where: { itemId },
    data: {
      nodes: nodes as unknown as Prisma.InputJsonValue,
      edges: edges as unknown as Prisma.InputJsonValue,
      updatedAt: new Date(),
    },
  });

  revalidatePath(`/canvas/${itemId}`);
  return { ok: true };
}

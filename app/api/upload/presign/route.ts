import { z } from "zod";
import { requireSessionOr401 } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";
import { StudyError } from "@/lib/study/logic";
import { requireRoom } from "@/lib/study/usage";

const schema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(50),
});

/**
 * Issues upload targets — the only thing this endpoint does. No bytes pass
 * through the server.
 *
 * This is a Route Handler rather than a Server Action for a concrete reason:
 * Next dispatches Server Actions one at a time per client, so presigning a
 * 20-image drop through an action would serialise the whole batch. Route
 * Handlers are outside that queue.
 *
 * Storage keys are read from the database, never taken from the request — a
 * client-supplied key would let a caller write anywhere in the bucket.
 */
export async function POST(request: Request) {
  const { session, response } = await requireSessionOr401();
  if (!session) return response;
  if (process.env.STORAGE_DRIVER === "vercel-blob" || process.env.VERCEL === "1")
    return Response.json({ error: "Kho này chỉ lưu ảnh từ vựng." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Danh sách tệp không hợp lệ." }, { status: 400 });
  }

  const items = await getDb().item.findMany({
    where: { id: { in: parsed.data.ids }, storageKey: { not: null } },
    select: { id: true, storageKey: true, mime: true, size: true },
  });

  try {
    await requireRoom({ demo: false, owner: session.user.id }, "files");
  } catch (e) {
    if (!(e instanceof StudyError)) throw e;
    return Response.json({ error: e.message }, { status: e.status });
  }

  const store = storage();
  const targets = await Promise.all(
    items.map(async (item) => ({
      id: item.id,
      ...(await store.createUploadTarget({
        key: item.storageKey!,
        contentType: item.mime ?? "application/octet-stream",
        maxBytes: item.size ?? 0,
      })),
    }))
  );

  return Response.json({ targets });
}

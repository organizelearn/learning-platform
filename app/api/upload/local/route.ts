import { link, open, unlink } from "node:fs/promises";
import { requireSessionOr401 } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";
import { ensureLocalDir, resolveLocalPath, verifyUploadToken } from "@/lib/storage/local";
import { requireRoom } from "@/lib/study/usage";
import { StudyError } from "@/lib/study/logic";

export async function PUT(request: Request) {
  const { session, response } = await requireSessionOr401();
  if (!session) return response;
  if (storage().name !== "local") return new Response(null, { status: 404 });
  const url = new URL(request.url);
  const target = verifyUploadToken(url.searchParams.get("token") ?? "");
  if (!target || request.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  const item = await getDb().item.findFirst({
    where: { storageKey: target.key }, select: { size: true, mime: true },
  });
  if (!item?.size || target.contentType !== item.mime || !request.body ||
      request.headers.get("content-type") !== item.mime ||
      Number(request.headers.get("content-length")) !== item.size)
    return new Response(null, { status: 400 });
  try {
    await requireRoom({ demo: false, owner: session.user.id }, "files");
  } catch (error) {
    if (error instanceof StudyError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
  await ensureLocalDir(target.key);
  const path = resolveLocalPath(target.key);
  const temp = path + "." + crypto.randomUUID() + ".part";
  const file = await open(temp, "wx");
  try {
    let size = 0;
    const reader = request.body.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > item.size) return new Response(null, { status: 413 });
      await file.writeFile(value);
    }
    if (size !== item.size) return new Response(null, { status: 400 });
    await file.close();
    await link(temp, path);
    return new Response(null, { status: 201 });
  } catch (e) {
    return new Response(null, { status: (e as NodeJS.ErrnoException).code === "EEXIST" ? 409 : 500 });
  } finally {
    await file.close();
    await unlink(temp);
  }
}

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { requireSessionOr401 } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";
import { resolveLocalPath } from "@/lib/storage/local";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireSessionOr401();
  if (!session) return response;
  const { id } = await params;
  const item = await getDb().item.findUnique({ where: { id } });
  const missing = () => new Response(null, { status: 404 });
  if (!item?.storageKey) return missing();
  const url = new URL(request.url);
  const thumb = url.searchParams.has("thumb") && item.type === "image";
  const key = item.storageKey + (thumb ? ".thumb.webp" : "");
  const remote = await storage().createReadUrl(key, 120);
  if (remote) return new Response(null, {
    status: 302, headers: { Location: remote, "Cache-Control": "private, no-store" },
  });
  const path = resolveLocalPath(key);
  const size = (await stat(path).catch(() => null))?.size;
  if (!size) return missing();
  const mime = thumb ? "image/webp" : item.mime ?? "application/octet-stream";
  const inline = /^(image\/(jpeg|png|gif|webp|avif)|video\/(mp4|webm|ogg)|audio\/(mpeg|ogg|wav)|application\/pdf|text\/plain)$/.test(mime);
  const disposition = inline && !url.searchParams.has("download") ? "inline" : "attachment";
  const filename = item.title + "." + key.split(".").pop();
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Type": inline ? mime : "application/octet-stream",
    "Content-Disposition": disposition + "; filename*=UTF-8''" + encodeURIComponent(filename).replaceAll("'", "%27"),
    "Accept-Ranges": "bytes",
  });
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const start = range ? (range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))) : 0;
  const end = range?.[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  const body = Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream;
  return new Response(body, { status: range ? 206 : 200, headers });
}

import sharp from "sharp";
import type { Prisma } from "@/lib/generated/prisma/client";
import { getDbUnfiltered } from "@/lib/db";
import { storage } from "@/lib/storage";
import { detectVideo, parseUrl } from "@/lib/detect";
import { requireRoom } from "@/lib/study/usage";

const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 512 * 1024;

/**
 * Blocks loopback and private ranges before any server-side fetch. Only I paste
 * links here, but a redirect from an external page could otherwise be pointed at
 * internal infrastructure.
 */
function isPublicHttpUrl(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const h = url.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h === "[::1]") return false;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (/^169\.254\./.test(h) || /^0\./.test(h)) return false;
  if (h.endsWith(".internal") || h.endsWith(".local")) return false;
  return true;
}

async function safeFetch(input: string, init?: RequestInit) {
  const url = parseUrl(input);
  if (!url || !isPublicHttpUrl(url)) throw new Error("URL không hợp lệ");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: ctrl.signal,
      redirect: "error",
      headers: { "user-agent": "StudyHub/1.0 (personal library)", ...init?.headers },
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
}

type Patch = {
  title?: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  progressTotal?: number | null;
  meta?: Prisma.InputJsonObject;
};

async function enrichVideo(url: string): Promise<Patch> {
  const ref = detectVideo(new URL(url));
  if (!ref) throw new Error("Không nhận ra video");

  const endpoint =
    ref.provider === "youtube"
      ? `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
      : `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`;

  const res = await safeFetch(endpoint);
  if (!res.ok) throw new Error(`oEmbed trả về ${res.status}`);

  const data = (await res.json()) as {
    title?: string;
    thumbnail_url?: string;
    author_name?: string;
    duration?: number;
  };

  return {
    title: data.title,
    description: data.author_name ?? null,
    thumbnailUrl: data.thumbnail_url ?? null,
    // YouTube's oEmbed omits duration, so the player reports it on first play
    // instead of us taking on a YouTube Data API key just for one number.
    progressTotal: data.duration ?? null,
    meta: {
      provider: ref.provider,
      videoId: ref.videoId,
      duration: data.duration ?? null,
      author: data.author_name ?? null,
    },
  };
}

async function enrichBook(isbnOrQuery: string, byIsbn: boolean): Promise<Patch> {
  const q = byIsbn ? `isbn:${isbnOrQuery}` : isbnOrQuery;
  const res = await safeFetch(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=1`
  );
  if (!res.ok) throw new Error(`Google Books trả về ${res.status}`);

  const data = (await res.json()) as {
    items?: {
      volumeInfo?: {
        title?: string;
        subtitle?: string;
        authors?: string[];
        pageCount?: number;
        description?: string;
        publishedDate?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
        industryIdentifiers?: { type: string; identifier: string }[];
      };
    }[];
  };

  const info = data.items?.[0]?.volumeInfo;
  if (!info?.title) throw new Error("Không tìm thấy sách này");

  const isbn13 = info.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier;
  const cover = (info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail)?.replace(
    /^http:/,
    "https:"
  );

  return {
    title: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
    description: info.description?.slice(0, 2000) ?? null,
    thumbnailUrl: cover ?? null,
    progressTotal: info.pageCount ?? null,
    meta: {
      author: info.authors?.join(", ") ?? null,
      isbn: byIsbn ? isbnOrQuery : (isbn13 ?? null),
      pageCount: info.pageCount ?? null,
      publishedDate: info.publishedDate ?? null,
      status: "want_to_read",
    },
  };
}

async function enrichLink(url: string): Promise<Patch> {
  const res = await safeFetch(url);
  if (!res.ok) throw new Error(`Trang trả về ${res.status}`);

  const reader = res.body?.getReader();
  if (!reader) throw new Error("Trang không có nội dung");

  // Only the head matters, and an unbounded read would be a memory hazard.
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_HTML_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => {});

  const html = new TextDecoder("utf-8").decode(
    chunks.reduce((acc, c) => {
      const next = new Uint8Array(acc.length + c.length);
      next.set(acc);
      next.set(c, acc.length);
      return next;
    }, new Uint8Array())
  );

  const pick = (re: RegExp) => html.match(re)?.[1]?.trim();
  const ogTitle = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  const titleTag = pick(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogDesc =
    pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ??
    pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const ogImage = pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  const siteName = pick(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i);

  const title = ogTitle ?? titleTag;
  if (!title) throw new Error("Trang không có tiêu đề");

  let thumb: string | null = null;
  if (ogImage) {
    try {
      thumb = new URL(decodeEntities(ogImage), url).toString();
    } catch {
      thumb = null;
    }
  }

  return {
    title: decodeEntities(title).slice(0, 300),
    description: ogDesc ? decodeEntities(ogDesc).slice(0, 1000) : null,
    thumbnailUrl: thumb,
    meta: { site: siteName ? decodeEntities(siteName) : new URL(url).hostname },
  };
}

/** Reads the uploaded image back to record real dimensions and build a thumbnail. */
async function enrichUploadedImage(storageKey: string): Promise<Patch> {
  const store = storage();
  const stream = await store.read(storageKey);
  if (!stream) throw new Error("Không đọc được tệp đã tải lên");

  const buf = Buffer.from(await new Response(stream).arrayBuffer());
  const meta = await sharp(buf).metadata();

  const thumbKey = `${storageKey}.thumb.webp`;
  const thumb = await sharp(buf)
    .rotate()
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer();

  await store.write(thumbKey, thumb);

  return {
    meta: {
      width: meta.width ?? null,
      height: meta.height ?? null,
      format: meta.format ?? null,
      thumbKey,
    },
  };
}

/**
 * Runs inside `after()` so quick-add returns immediately. Failure is recorded,
 * never swallowed: the UI shows the reason and offers manual editing.
 */
export async function enrichItem(itemId: string) {
  const db = getDbUnfiltered();

  try {
    const item = await db.item.findUnique({ where: { id: itemId } });
    if (!item || item.deletedAt) return;

    const owner = process.env.STUDY_OWNER_ID?.trim();
    if (!owner) return;
    // Thumbnails and page details can wait, so they stop first when space gets tight.
    await requireRoom({ demo: false, owner }, item.type === "image" ? "files" : "db", true);

    const meta = (item.meta ?? {}) as Prisma.JsonObject;
    let patch: Patch;

    if (item.type === "video" && item.url) {
      patch = await enrichVideo(item.url);
    } else if (item.type === "book") {
      const isbn = typeof meta.isbn === "string" ? meta.isbn : null;
      patch = isbn
        ? await enrichBook(isbn, true)
        : await enrichBook(String(meta.query ?? item.title), false);
    } else if (item.type === "image" && item.storageKey) {
      patch = await enrichUploadedImage(item.storageKey);
    } else if (item.url) {
      patch = await enrichLink(item.url);
    } else {
      await db.item.update({ where: { id: itemId }, data: { enrichStatus: "done" } });
      return;
    }

    const latest = await db.item.findUnique({ where: { id: itemId } });
    if (!latest || latest.deletedAt) return;
    const unchanged = latest.updatedAt.getTime() === item.updatedAt.getTime();
    await db.item.updateMany({
      where: { id: itemId, deletedAt: null, updatedAt: latest.updatedAt },
      data: {
        ...(unchanged && patch.title ? { title: patch.title } : {}),
        ...(unchanged && patch.description ? { description: patch.description } : {}),
        thumbnailUrl: patch.thumbnailUrl ?? item.thumbnailUrl,
        ...(unchanged && patch.progressTotal ? { progressTotal: patch.progressTotal } : {}),
        meta: { ...(latest.meta as Prisma.JsonObject), ...(patch.meta ?? {}) },
        enrichStatus: "done",
        enrichError: null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không lấy được thông tin";
    await db.item
      .update({
        where: { id: itemId },
        data: { enrichStatus: "failed", enrichError: message.slice(0, 300) },
      })
      .catch(() => {});
  }
}

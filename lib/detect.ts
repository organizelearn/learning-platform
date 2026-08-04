import type { ItemType } from "@/lib/generated/prisma/enums";

export type VideoRef = { provider: "youtube" | "vimeo"; videoId: string };

const YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);
const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg|bmp|heic)(\?|#|$)/i;

export function parseUrl(raw: string): URL | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

export function detectVideo(url: URL): VideoRef | null {
  const host = url.hostname.toLowerCase();

  if (YT_HOSTS.has(host)) {
    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      return id ? { provider: "youtube", videoId: id } : null;
    }
    const v = url.searchParams.get("v");
    if (v) return { provider: "youtube", videoId: v };
    // /shorts/<id>, /embed/<id>, /live/<id>
    const m = url.pathname.match(/\/(shorts|embed|live)\/([^/?#]+)/);
    if (m) return { provider: "youtube", videoId: m[2] };
    return null;
  }

  if (VIMEO_HOSTS.has(host)) {
    const m = url.pathname.match(/\/(?:video\/)?(\d+)/);
    return m ? { provider: "vimeo", videoId: m[1] } : null;
  }

  return null;
}

/** ISBN-10 or ISBN-13, tolerating the hyphens people actually paste. */
export function detectIsbn(raw: string): string | null {
  const compact = raw.replace(/[\s-]/g, "").toUpperCase();
  if (!/^(\d{9}[\dX]|\d{13})$/.test(compact)) return null;

  if (compact.length === 10) {
    const sum = [...compact].reduce(
      (acc, ch, i) => acc + (ch === "X" ? 10 : Number(ch)) * (10 - i),
      0
    );
    return sum % 11 === 0 ? compact : null;
  }

  const sum = [...compact].reduce(
    (acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3),
    0
  );
  return sum % 10 === 0 ? compact : null;
}

export function typeForMime(mime: string, filename = ""): ItemType {
  const m = mime.toLowerCase();
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "document";
  if (
    m === "application/pdf" ||
    m.startsWith("text/") ||
    m.includes("word") ||
    m.includes("presentation") ||
    m.includes("spreadsheet") ||
    m.includes("opendocument") ||
    /\.(pdf|docx?|pptx?|md|markdown|txt|rtf|epub)$/i.test(filename)
  ) {
    return "document";
  }
  return "document";
}

export type Detected =
  | { kind: "video"; type: "video"; url: string; ref: VideoRef }
  | { kind: "image-url"; type: "image"; url: string }
  | { kind: "isbn"; type: "book"; isbn: string }
  | { kind: "link"; type: "document"; url: string }
  | { kind: "text"; type: "note"; text: string };

/**
 * Rule 1: the user never picks a type. Paste a link and it becomes a video or an
 * article; type words and it becomes a note; an ISBN becomes a book.
 */
export function detectFromText(raw: string): Detected {
  const text = raw.trim();

  const isbn = detectIsbn(text);
  if (isbn) return { kind: "isbn", type: "book", isbn };

  const url = parseUrl(text);
  if (url) {
    const video = detectVideo(url);
    if (video) return { kind: "video", type: "video", url: url.toString(), ref: video };
    if (IMAGE_EXT.test(url.pathname)) {
      return { kind: "image-url", type: "image", url: url.toString() };
    }
    return { kind: "link", type: "document", url: url.toString() };
  }

  return { kind: "text", type: "note", text };
}

/** A provisional title so a card can render before enrichment finishes. */
export function provisionalTitle(d: Detected): string {
  switch (d.kind) {
    case "video":
    case "link":
    case "image-url":
      return d.url.replace(/^https?:\/\//, "").replace(/\/$/, "").slice(0, 120);
    case "isbn":
      return `ISBN ${d.isbn}`;
    case "text": {
      const firstLine = d.text.split("\n")[0].trim();
      return (firstLine || "Ghi chú").slice(0, 120);
    }
  }
}

export function humanSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n < 10 && i > 0 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
}

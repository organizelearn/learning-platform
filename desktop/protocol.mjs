import { createReadStream } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { typeOf } from "./names.mjs";

// study-local://app/…        the library's own pages, built into dist
// study-local://item/<ID>    one file of the library, found by its ID and never by a path
export const SCHEME = "study-local";
export const APP = SCHEME + "://app";

const policy = [
  "default-src 'none'",
  // PDF.js decodes some pictures with WebAssembly.
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' study-local: blob: data:",
  "media-src study-local:",
  "connect-src 'self' study-local:",
  "worker-src 'self' blob:",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");
const appTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm",
};
const plain = (status, headers = {}) => new Response(null, { status, headers });

// One range, as media players and PDF.js send it. `null` means the range cannot be satisfied.
export function rangeOf(header, size) {
  if (!header) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return undefined;
  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start >= size || start > end || (!first && !Number(last)) ? null : { start, end };
}

async function page(url, dist) {
  const name = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const root = await realpath(dist);
  const file = await realpath(path.join(root, name));
  const back = path.relative(root, file);
  if (back.startsWith("..") || path.isAbsolute(back)) return plain(403);
  return new Response(await readFile(file), {
    headers: {
      "Content-Type": appTypes[path.extname(file)] ?? "application/octet-stream",
      "Content-Security-Policy": policy,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}

/** `library` returns the open library, or undefined. */
export async function serve(request, { library, dist }) {
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405);
  const url = new URL(request.url);
  try {
    if (url.host === "app") return await page(url, dist);
    if (url.host !== "item") return plain(404);
    const open = library();
    const id = url.pathname.slice(1);
    if (!open || !/^[a-z0-9-]{1,80}$/i.test(id)) return plain(404);
    const { path: file, name } = await open.fileOf(id);
    const { size, mtime } = await stat(file);
    const headers = {
      "Content-Type": typeOf(name),
      "Accept-Ranges": "bytes",
      "Last-Modified": mtime.toUTCString(),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      // A picture or a text can never act as a page of the app.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Access-Control-Allow-Origin": APP,
      "Access-Control-Expose-Headers": "Accept-Ranges, Content-Range, Content-Length, Last-Modified",
    };
    const range = rangeOf(request.headers.get("range"), size);
    if (range === null) return plain(416, { ...headers, "Content-Range": "bytes */" + size });
    const { start, end } = range ?? { start: 0, end: size - 1 };
    const length = Math.max(0, end - start + 1);
    let body = null;
    if (request.method === "GET" && length) {
      const stream = createReadStream(file, { start, end });
      // Seeking in a video drops the previous answer half way.
      stream.on("error", () => undefined);
      body = Readable.toWeb(stream);
    }
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        ...headers,
        "Content-Length": String(length),
        ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
      },
    });
  } catch {
    // The reason may contain a path of this machine.
    return plain(404);
  }
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { StorageDriver, UploadTarget } from "./index";

const ROOT = path.join(process.cwd(), ".storage");

function secret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is required to sign upload tokens");
  return s;
}

/**
 * The dev driver still hands out a capability rather than a plain path, so the
 * upload flow is shape-identical to R2's presigned PUT and swapping drivers
 * changes no client code.
 */
export function signUploadToken(key: string, contentType: string, expiresAt: number) {
  const payload = `${key}\n${contentType}\n${expiresAt}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyUploadToken(token: string) {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  const payload = Buffer.from(body, "base64url").toString();
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const [key, contentType, exp] = payload.split("\n");
  if (!key || Number(exp) < Date.now()) return null;

  return { key, contentType };
}

/** Guards against `..` traversal in a key before it ever touches the filesystem. */
export function resolveLocalPath(key: string) {
  const full = path.resolve(ROOT, key);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) {
    throw new Error("Đường dẫn tệp không hợp lệ");
  }
  return full;
}

export const localDriver: StorageDriver = {
  name: "local",

  async createUploadTarget({ key, contentType }): Promise<UploadTarget> {
    const token = signUploadToken(key, contentType, Date.now() + 10 * 60 * 1000);
    return {
      url: `/api/upload/local?token=${encodeURIComponent(token)}`,
      method: "PUT",
      headers: { "content-type": contentType },
    };
  },

  // Local reads stream through /api/files/[id]; there is no separate URL to sign.
  async createReadUrl() {
    return null;
  },

  async read(key) {
    const full = resolveLocalPath(key);
    if (!existsSync(full)) return null;
    const s = await stat(full);
    if (!s.isFile()) return null;
    return Readable.toWeb(createReadStream(full)) as ReadableStream;
  },

  async delete(key) {
    await rm(resolveLocalPath(key), { force: true });
  },
};

export async function ensureLocalDir(key: string) {
  await mkdir(path.dirname(resolveLocalPath(key)), { recursive: true });
}

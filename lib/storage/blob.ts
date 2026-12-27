import { del, get, list, put } from "@vercel/blob";
import type { StorageDriver } from "./index";
import { wordObject } from "./word-key";

function imageOnly(key: string) {
  if (!wordObject.test(key)) throw Error("Kho Blob chỉ dành cho ảnh từ vựng.");
  return key;
}

// Dedicated private store. Keep URLs and credentials on the server.
export const blobDriver: StorageDriver = {
  name: "vercel-blob",
  async createUploadTarget() {
    throw Error("Chỉ tải ảnh qua mục Từ của tôi.");
  },
  async createReadUrl() {
    return null;
  },
  async read(key) {
    const result = await get(imageOnly(key), { access: "private", useCache: false });
    return result?.stream ?? null;
  },
  async write(key, data) {
    await put(imageOnly(key), Buffer.from(data), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "image/webp",
    });
  },
  async delete(key) {
    await del(imageOnly(key));
  },
};

// Count all objects, including uploads that were never attached to a word.
type ReadPage = (options: { cursor?: string; limit: number; abortSignal: AbortSignal }) =>
  Promise<{ blobs: { size: number }[]; hasMore: boolean; cursor?: string }>;
export async function blobBytes(page: ReadPage = list) {
  const abortSignal = AbortSignal.timeout(4000);
  let cursor: string | undefined;
  let bytes = 0;
  do {
    const result = await page({ cursor, limit: 1000, abortSignal });
    for (const blob of result.blobs) bytes += blob.size;
    if (!result.hasMore) break;
    if (!result.cursor || result.cursor === cursor) throw Error("Thiếu số đo Blob.");
    cursor = result.cursor;
  } while (cursor);
  return bytes;
}

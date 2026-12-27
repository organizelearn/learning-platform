import { localDriver } from "./local";
import { r2Driver } from "./r2";
import { blobDriver } from "./blob";

export type UploadTarget = {
  /** Where the browser PUTs the bytes. Never routed through the app server. */
  url: string;
  method: "PUT";
  headers: Record<string, string>;
};

export type StorageDriver = {
  name: string;
  createUploadTarget(args: {
    key: string;
    contentType: string;
    maxBytes: number;
  }): Promise<UploadTarget>;
  /** Short-lived read URL, or null when the driver streams through the app. */
  createReadUrl(key: string, ttlSeconds: number): Promise<string | null>;
  read(key: string): Promise<ReadableStream | null>;
  /** Server-side write for thumbnails and backup restoration. */
  write(key: string, data: Uint8Array): Promise<void>;
  delete(key: string): Promise<void>;
};

/**
 * R2 in production, local disk in development. Reads always go through
 * /api/files/[id], which authenticates first and only then redirects to a
 * short-lived presigned URL — so a copied URL dies with the session or the TTL,
 * whichever comes first.
 */
export function storage(): StorageDriver {
  if (process.env.STORAGE_DRIVER === "vercel-blob") return blobDriver;
  if (process.env.VERCEL === "1") throw Error("Chưa cấu hình kho ảnh riêng tư trên Vercel.");
  return process.env.STORAGE_DRIVER === "r2" ? r2Driver : localDriver;
}

/** Keys are opaque UUIDs: a guessable key plus a public bucket would expose everything. */
export function storageKeyFor(itemId: string, filename: string) {
  const ext = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "bin";
  const safeExt = /^[a-z0-9]{1,8}$/.test(ext) ? ext : "bin";
  return `items/${itemId}.${safeExt}`;
}

import { createHash } from "node:crypto";
import { createReadStream, existsSync, lstatSync, readdirSync } from "node:fs";
import { mkdir, open, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { wordImageKey, wordObject } from "../storage/word-key";
import {
  BACKUP_VERSION,
  countRows,
  entryOf,
  readTables,
  requireEmpty,
  restoreTables,
  sha256,
  storedKeys,
  tableFiles,
  verifyBackup,
  type Copy,
  type FileEntry,
  type Manifest,
  type Rows,
  type Source,
} from "./backup";

export type Files = { read(key: string): Promise<ReadableStream | null> };

function inside(root: string, name: string) {
  const full = path.resolve(root, name);
  if (!full.startsWith(path.resolve(root) + path.sep)) throw Error("Đường dẫn không hợp lệ " + name);
  return full;
}

// Works in "<target>.incomplete" and gives the folder its real name only when all of it is there.
export async function exportFolder(
  db: PrismaClient,
  ownerId: string,
  target: string,
  storage: Files,
  skipMissing = false,
): Promise<Manifest> {
  const work = target + ".incomplete";
  for (const dir of [target, work])
    if (existsSync(dir)) throw Error("Đã có " + dir + ". Chọn tên khác, không ghi đè bản cũ.");
  await mkdir(work, { recursive: true });
  const now = new Date().toISOString();
  const rows = await readTables(db, ownerId);
  const files: FileEntry[] = [];
  const missing: string[] = [];
  for (const { path: name, text } of tableFiles(rows, now.slice(0, 10))) {
    const full = inside(work, name);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, text, { flag: "wx" });
    files.push(entryOf(name, text));
  }
  for (const key of storedKeys(rows)) {
    const stream = await storage.read(key);
    if (!stream) {
      missing.push(key);
      continue;
    }
    const name = "files/" + key;
    const full = inside(work, name);
    await mkdir(path.dirname(full), { recursive: true });
    const hash = createHash("sha256");
    let bytes = 0;
    const file = await open(full, "wx");
    try {
      const reader = (stream as ReadableStream<Uint8Array>).getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        await file.write(part.value);
        hash.update(part.value);
        bytes += part.value.length;
      }
    } finally {
      await file.close();
    }
    files.push({ path: name, sha256: hash.digest("hex"), bytes });
  }
  if (missing.length && !skipMissing)
    throw Error(
      `Thiếu ${missing.length} tệp đã tải lên, ví dụ ${missing[0]}. Bản dở nằm ở ${work}.`,
    );
  const manifest: Manifest = {
    app: "StudyHub",
    schemaVersion: BACKUP_VERSION,
    snapshotAt: now,
    demo: false,
    counts: countRows(rows),
    files,
    missing,
  };
  await writeFile(path.join(work, "manifest.json"), JSON.stringify(manifest, null, 1), { flag: "wx" });
  // Read back from disk before calling it done.
  await verifyBackup(await folderSource(work));
  await rename(work, target);
  return manifest;
}

export async function restoreAll(
  db: PrismaClient,
  ownerId: string,
  source: Source,
  manifest: Manifest,
  rows: Rows,
  storage: Files & { write(key: string, data: Uint8Array): Promise<void> },
) {
  if (manifest.demo) throw Error("Bản sao của kho thử không được đưa vào kho thật.");
  await requireEmpty(db, ownerId);
  // Files first: one that is left over does no harm, a row without its file does.
  for (const file of manifest.files) {
    if (!file.path.startsWith("files/")) continue;
    const original = file.path.slice(6);
    const image = wordObject.exec(original);
    const key = image ? wordImageKey(ownerId, image[1]) : original;
    const old = await storage.read(key);
    if (old) {
      const same = sha256(new Uint8Array(await new Response(old).arrayBuffer())) === file.sha256;
      if (!same) throw Error("Kho tệp đích đã có tệp khác cùng tên " + key);
    } else await storage.write(key, await source.bytes(file.path));
  }
  return restoreTables(db, ownerId, rows);
}

// A folder from the command, or the single JSON file saved in the app.
export async function openBackup(target: string): Promise<Source> {
  if (lstatSync(target).isFile()) {
    const copy = JSON.parse(await readFile(target, "utf8")) as Copy;
    const text = async (name: string) => copy.files[name];
    return {
      manifest: copy.manifest,
      paths: Object.keys(copy.files ?? {}),
      text,
      bytes: async (name) => Buffer.from(copy.files[name]),
      check: async (name) => ({
        sha256: sha256(copy.files[name]),
        bytes: Buffer.byteLength(copy.files[name]),
      }),
    };
  }
  if (target.endsWith(".incomplete")) throw Error("Bản sao này chưa hoàn tất.");
  return folderSource(target);
}
async function folderSource(target: string): Promise<Source> {
  const paths: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(path.join(target, dir), { withFileTypes: true })) {
      const name = dir ? dir + "/" + e.name : e.name;
      if (e.isSymbolicLink()) throw Error("Bản sao không được chứa liên kết hệ thống: " + name);
      if (e.isDirectory()) walk(name);
      else if (name !== "manifest.json") paths.push(name);
    }
  };
  walk("");
  const manifest = JSON.parse(
    await readFile(path.join(target, "manifest.json"), "utf8").catch(() => {
      throw Error("Không có manifest.json nên bản sao chưa hoàn tất.");
    }),
  );
  return {
    manifest,
    paths,
    text: (name) => readFile(inside(target, name), "utf8"),
    bytes: (name) => readFile(inside(target, name)),
    check: async (name) => {
      const hash = createHash("sha256");
      let bytes = 0;
      for await (const part of createReadStream(inside(target, name))) {
        hash.update(part);
        bytes += part.length;
      }
      return { sha256: hash.digest("hex"), bytes };
    },
  };
}

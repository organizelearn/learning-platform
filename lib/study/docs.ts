import { createHash } from "node:crypto";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { getDbUnfiltered } from "@/lib/db";
import { StudyError } from "./logic";
import { demoFolder, writeOnce, type Actor } from "./store";

// Versioned personal documents: the learning path, exam outlines, notebook and settings.
// A save adds a version. Nothing is edited or removed in place.
export type Doc<T> = {
  id: string;
  key: string;
  version: number;
  at: string;
  digest: string;
  value: T;
};

const root = (actor: Actor & { demo: true }) =>
  path.join(demoFolder(actor), "docs");
const file = (version: number) => String(version).padStart(8, "0") + ".json";
function folder(actor: Actor & { demo: true }, key: string) {
  if (!/^[a-z]+(:[a-zA-Z0-9-]{1,80})?$/.test(key)) throw Error("Khóa tài liệu");
  return path.join(root(actor), key.replace(":", "__"));
}
const owned = <T>(row: { doc: unknown }) => row.doc as Doc<T>;

// Newest first.
export async function docVersions<T>(
  actor: Actor,
  key: string,
  take = 20,
): Promise<Doc<T>[]> {
  if (actor.demo) {
    const dir = folder(actor, key);
    await mkdir(dir, { recursive: true });
    const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
    return Promise.all(
      files
        .sort()
        .reverse()
        .slice(0, take)
        .map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8"))),
    );
  }
  const rows = await getDbUnfiltered().studyDoc.findMany({
    where: { ownerId: actor.owner, key },
    orderBy: { version: "desc" },
    take,
    select: { doc: true },
  });
  return rows.map(owned<T>);
}

export const latestDoc = async <T>(actor: Actor, key: string) =>
  (await docVersions<T>(actor, key, 1))[0] as Doc<T> | undefined;

export async function docVersion<T>(actor: Actor, key: string, version: number): Promise<Doc<T> | undefined> {
  if (actor.demo) {
    const raw = await readFile(path.join(folder(actor, key), file(version)), "utf8").catch(() => undefined);
    return raw ? JSON.parse(raw) : undefined;
  }
  const row = await getDbUnfiltered().studyDoc.findUnique({
    where: { ownerId_key_version: { ownerId: actor.owner, key, version } },
    select: { doc: true },
  });
  return row ? owned<T>(row) : undefined;
}

// The latest version of every document whose key starts with "prefix:".
export async function listDocs<T>(actor: Actor, prefix: string) {
  if (!actor.demo) {
    const rows = await getDbUnfiltered().$queryRaw<{ doc: unknown }[]>`
      SELECT DISTINCT ON ("key") "doc" FROM "StudyDoc"
      WHERE "ownerId" = ${actor.owner} AND starts_with("key", ${prefix + ":"})
      ORDER BY "key", "version" DESC`;
    return rows.map(owned<T>);
  }
  await mkdir(root(actor), { recursive: true });
  const keys = (await readdir(root(actor)))
    .filter((d) => d.startsWith(prefix + "__"))
    .map((d) => d.replace("__", ":"));
  const docs = await Promise.all(keys.map((k) => latestDoc<T>(actor, k)));
  return docs.filter((d): d is Doc<T> => !!d);
}

async function byId<T>(actor: Actor, key: string, id: string) {
  if (actor.demo)
    return (await docVersions<T>(actor, key, 200)).find((d) => d.id === id);
  const row = await getDbUnfiltered().studyDoc.findUnique({
    where: { ownerId_id: { ownerId: actor.owner, id } },
    select: { doc: true },
  });
  const doc = row && owned<T>(row);
  if (doc && doc.key !== key)
    throw new StudyError("Mã thao tác đã được dùng cho dữ liệu khác.", 409);
  return doc ?? undefined;
}

// (owner, key, version) is the lock: only one writer can create base + 1.
async function insert<T>(actor: Actor, doc: Doc<T>) {
  if (actor.demo)
    return writeOnce(folder(actor, doc.key), file(doc.version), doc);
  const { count } = await getDbUnfiltered().studyDoc.createMany({
    data: [
      {
        ownerId: actor.owner,
        key: doc.key,
        version: doc.version,
        id: doc.id,
        doc: JSON.parse(JSON.stringify(doc)),
      },
    ],
    skipDuplicates: true,
  });
  return count === 1;
}

// Adds several first versions at once. A document that already exists must be the same one.
export async function insertDocs<T>(actor: Actor, docs: Doc<T>[]) {
  if (actor.demo) {
    for (const doc of docs) {
      await mkdir(folder(actor, doc.key), { recursive: true });
      await insert(actor, doc);
    }
  } else
    await getDbUnfiltered().studyDoc.createMany({
      data: docs.map((doc) => ({
        ownerId: actor.owner,
        key: doc.key,
        version: doc.version,
        id: doc.id,
        doc: JSON.parse(JSON.stringify(doc)),
      })),
      skipDuplicates: true,
    });
  const stored = await firstVersions<T>(actor, docs.map((d) => d.key));
  return docs.map((doc) => {
    const found = stored.get(doc.key);
    if (found?.digest !== doc.digest)
      throw new StudyError("Mã thao tác đã được dùng cho dữ liệu khác.", 409);
    return found;
  });
}
export async function firstVersions<T>(actor: Actor, keys: string[]) {
  const rows: Doc<T>[] = [];
  if (actor.demo) {
    for (const key of keys) {
      const name = path.join(folder(actor, key), file(1));
      const raw = await readFile(name, "utf8").catch(() => undefined);
      if (raw) rows.push(JSON.parse(raw));
    }
  } else
    rows.push(
      ...(
        await getDbUnfiltered().studyDoc.findMany({
          where: { ownerId: actor.owner, key: { in: keys }, version: 1 },
          select: { doc: true },
        })
      ).map(owned<T>),
    );
  return new Map(rows.map((d) => [d.key, d]));
}

// Saves once per operation ID. A retry returns the first result, a stale base is refused.
export async function saveDoc<T>(
  actor: Actor,
  key: string,
  input: { id: string; baseVersion: number },
  build: (current: T | undefined) => T | Promise<T>,
  // What a retry must repeat. Differs from `input` when the server picks the base itself.
  request: unknown = input,
): Promise<Doc<T>> {
  const digest = createHash("sha256")
    .update(JSON.stringify(request))
    .digest("hex");
  const replay = (saved: Doc<T>) => {
    if (saved.digest !== digest)
      throw new StudyError("Mã thao tác đã được dùng cho dữ liệu khác.", 409);
    return saved;
  };
  // Read before looking up the ID, so a parallel retry is found here or by the insert.
  const current = await latestDoc<T>(actor, key);
  const known = await byId<T>(actor, key, input.id);
  if (known) return replay(known);
  const version = current?.version ?? 0;
  const conflict = () =>
    new StudyError("Dữ liệu đã đổi ở nơi khác. Hãy xem bản mới.", 409);
  if (version !== input.baseVersion) throw conflict();
  const doc: Doc<T> = {
    id: input.id,
    key,
    version: version + 1,
    at: new Date().toISOString(),
    digest,
    value: await build(current?.value),
  };
  if (await insert(actor, doc)) return doc;
  const saved = await byId<T>(actor, key, input.id);
  if (saved) return replay(saved);
  throw conflict();
}

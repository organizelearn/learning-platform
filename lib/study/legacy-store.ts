import { createHash, randomUUID } from "node:crypto";
import { firstVersions, insertDocs, latestDoc, listDocs, saveDoc } from "./docs";
import { mergeArchive, type Archive, type Conversion } from "./legacy-import";
import type { Actor } from "./store";
import { sameJson } from "./types";
import type { Note, Word } from "./words";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

export type LegacyReport = { added: number; known: number; attempts: number };
// Words and notes keep the ID that follows from the old one, so a second run adds nothing.
export async function applyLegacy(
  actor: Actor,
  { words, notes, archive, archiveKey, held }: Conversion,
): Promise<LegacyReport> {
  if (held.length)
    throw Error(`Còn ${held.length} dòng chưa khớp. Chưa ghi gì vào kho mới.`);
  const key = "legacy:" + archiveKey;
  const old = await latestDoc<Archive>(actor, key);
  const { archive: merged, conflicts } = mergeArchive(old?.value, archive);
  if (conflicts.length)
    throw Error(
      `${conflicts.length} dòng lịch sử khác với lần nhập trước, ví dụ ${conflicts[0]}. Chưa ghi gì.`,
    );
  const docs = [
    ...words.map(({ key, value }) => ({ key: "word:" + key, id: key, value: value as Word | Note })),
    ...notes.map(({ key, value }) => ({ key: "note:" + key, id: key, value: value as Word | Note })),
  ];
  const known = await firstVersions(actor, docs.map((d) => d.key));
  const fresh = docs.filter((d) => !known.has(d.key));
  const at = new Date().toISOString();
  for (let i = 0; i < fresh.length; i += 500)
    await insertDocs(
      actor,
      fresh.slice(i, i + 500).map((d) => ({ ...d, version: 1, at, digest: digest(d.value) })),
    );
  // Written last: its presence says that everything before it is there.
  if (!old || !sameJson(old.value, merged))
    await saveDoc<Archive>(
      actor,
      key,
      { id: randomUUID(), baseVersion: old?.version ?? 0 },
      () => merged,
      { sha256: archive.sha256 },
    );
  return {
    added: fresh.length,
    known: docs.length - fresh.length,
    attempts: merged.tables.attempts?.length ?? 0,
  };
}

// Hides or shows what came from one profile. Nothing is deleted.
export async function switchLegacy(actor: Actor, profile: string, archived: boolean) {
  let changed = 0;
  for (const prefix of ["word", "note"])
    for (const doc of await listDocs<Word | Note>(actor, prefix)) {
      if (doc.value.legacy?.profile !== profile || !!doc.value.archived === archived)
        continue;
      await saveDoc<Word | Note>(
        actor,
        doc.key,
        { id: randomUUID(), baseVersion: doc.version },
        (value) => ({ ...value!, archived }),
      );
      ++changed;
    }
  return changed;
}

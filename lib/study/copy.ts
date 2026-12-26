import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getDbUnfiltered } from "@/lib/db";
import { readTables, studyTables, type Rows } from "./backup";
import { catalogFor, demoFolder, historyFor, type Actor } from "./store";
import type { Doc } from "./docs";

// The study part in the shape of the tables, also for the demo, which has no database.
export async function studyRows(actor: Actor): Promise<Rows> {
  if (!actor.demo) return readTables(getDbUnfiltered(), actor.owner, studyTables);
  const root = path.join(demoFolder(actor), "docs");
  const folders = await readdir(root).catch(() => [] as string[]);
  const docs: Doc<unknown>[] = [];
  for (const folder of folders)
    for (const file of await readdir(path.join(root, folder)))
      if (file.endsWith(".json"))
        docs.push(JSON.parse(await readFile(path.join(root, folder, file), "utf8")));
  const catalog = await catalogFor(actor);
  const ownerId = "demo";
  return {
    StudyEdition: [{ digest: catalog.digest, catalog }],
    StudyPointer: [{ id: "main", digest: catalog.digest }],
    StudyDoc: docs.map((doc) => ({
      ownerId,
      key: doc.key,
      version: doc.version,
      id: doc.id,
      doc,
      createdAt: doc.at,
    })),
    StudyEvent: (await historyFor(actor)).map((receipt) => ({
      ownerId,
      id: receipt.id,
      topicId: receipt.topicId,
      kind: receipt.kind,
      digest: receipt.digest,
      receipt,
      createdAt: receipt.receivedAt ?? receipt.at,
    })),
  };
}

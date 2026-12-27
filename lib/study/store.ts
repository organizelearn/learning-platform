import {
  mkdir,
  readFile,
  readdir,
  writeFile,
  link,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { getDbUnfiltered } from "@/lib/db";
import {
  checkCorrection,
  grade,
  replay,
  StudyError,
  type Catalog,
} from "./logic";
import { isDeckTopic } from "./deck";
import { deckCatalog } from "./deck-store";
import { isPackTopic, packCatalogFor } from "./packs";
import { withWords } from "./personal-store";
import { reviewAccess } from "./review";
import { missingBefore } from "./search";
import { completedTopics, type Receipt, type Submission } from "./types";
import { isWordTopic } from "./words";

const folder = path.join(process.cwd(), ".storage", "study-demo");
const run = process.env.STUDY_TEST_RUN;
// Browser tests use one server and give each test its own space inside the run.
export const testing = !!run && /^\d+$/.test(run);
export const demoFolder = (actor: { space?: string }) =>
  testing
    ? path.join(folder, "test-" + run, actor.space ?? "shared")
    : path.join(folder, "results");

// Atomic and exclusive: the full file appears under its name, or false if it already exists.
export async function writeOnce(dir: string, name: string, value: unknown) {
  const tmp = path.join(dir, randomUUID() + ".tmp");
  await writeFile(tmp, JSON.stringify(value), { flag: "wx" });
  try {
    await link(tmp, path.join(dir, name));
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    return false;
  } finally {
    await unlink(tmp);
  }
}

export type Actor = { demo: true; space?: string } | { demo: false; owner: string };

const EMPTY: Catalog = {
  digest: createHash("sha256").update("empty").digest("hex"),
  entries: [],
};
// Published editions are immutable and content-addressed. Keep only the latest
// shared lessons in a warm instance. Decks, notes and progress stay per request.
let published: Catalog | undefined;
export async function catalogFor(actor: Actor): Promise<Catalog> {
  if (actor.demo)
    return JSON.parse(
      await readFile(path.join(folder, "catalog.json"), "utf8"),
    );
  const db = getDbUnfiltered();
  const active = await db.studyPointer.findUnique({ where: { id: "main" } });
  if (!active) return EMPTY;
  if (published?.digest === active.digest) return published;
  const edition = await db.studyEdition.findUniqueOrThrow({
    where: { digest: active.digest }, select: { catalog: true },
  });
  published = edition.catalog as unknown as Catalog;
  return published;
}

const gradable = async (actor: Actor, input: Submission) => {
  const { topicId } = input;
  if (isDeckTopic(topicId)) return deckCatalog(actor, input);
  if (isPackTopic(topicId)) {
    const pack = packCatalogFor(topicId, input.digest);
    if (!pack) throw new StudyError("Không tìm thấy chủ đề trong gói có sẵn.", 404);
    return pack;
  }
  const catalog = await catalogFor(actor);
  return isWordTopic(topicId) ? withWords(actor, catalog) : catalog;
};
// A lesson can always be read, but it is confirmed only after the ones it builds on.
function checkBefore(catalog: Catalog, input: Submission, done: Set<string>) {
  if (input.kind !== "complete") return;
  const items = catalog.entries.map((e) => e.lesson.item);
  const item = items.find((i) => i.id === input.topicId);
  const [first] = item ? missingBefore(item, items, done) : [];
  if (first) throw new StudyError(`Hãy học “${first.title}” trước.`, 409);
}
const cardKinds = new Set(["recall", "practice"]);
async function localReceipt(dir: string, file: string): Promise<Receipt> {
  return JSON.parse(await readFile(path.join(dir, file), "utf8"));
}

export async function historyFor(actor: Actor): Promise<Receipt[]> {
  if (actor.demo) {
    const dir = demoFolder(actor);
    await mkdir(dir, { recursive: true });
    const files = (await readdir(dir)).filter((name) =>
      name.endsWith(".json"),
    );
    const rows = await Promise.all(files.map((f) => localReceipt(dir, f)));
    return rows.sort((a, b) => b.at.localeCompare(a.at));
  }
  const rows = await getDbUnfiltered().studyEvent.findMany({
    where: { ownerId: actor.owner },
    select: { receipt: true },
    orderBy: { createdAt: "desc" },
  });
  // An answer written offline arrives late but belongs to when it happened.
  return rows
    .map((row) => row.receipt as unknown as Receipt)
    .sort((a, b) => b.at.localeCompare(a.at));
}

export async function submit(
  actor: Actor,
  input: Submission,
): Promise<Receipt> {
  if (actor.demo) {
    const events = await historyFor(actor);
    const previous = events.find((r) => r.id === input.id);
    if (previous) return replay(previous, input);
    const catalog = await gradable(actor, input);
    const revision = catalog.entries.find(
      (x) => x.lesson.item.id === input.topicId,
    )?.lesson.item.revision;
    const done = isWordTopic(input.topicId) ||
      (cardKinds.has(input.kind) && input.cardId
        ? reviewAccess(events)(input.topicId, input.cardId)
        : events.some((r) =>
            r.topicId === input.topicId && r.kind === "complete" &&
            (cardKinds.has(input.kind) || r.revision === revision),
          ));
    if (input.replaces)
      checkCorrection(
        input,
        events.find((r) => r.id === input.replaces),
        events.some((r) => r.replaces === input.replaces),
      );
    checkBefore(
      catalog,
      input,
      completedTopics(catalog.entries.map((e) => e.lesson.item), events),
    );
    const receipt = grade(catalog, input, done);
    const target = input.id + ".json";
    const dir = demoFolder(actor);
    if (await writeOnce(dir, target, receipt)) return receipt;
    return replay(await localReceipt(dir, target), input);
  }
  const db = getDbUnfiltered();
  const ownerId = actor.owner;
  const { id, topicId, digest, kind } = input;
  const where = { ownerId_id: { ownerId, id } };
  const old = await db.studyEvent.findUnique({ where });
  if (old) return replay(old.receipt as unknown as Receipt, input);
  let catalog = await gradable(actor, input);
  // Written offline against an older edition: grade it with that one, while the lesson is still published.
  if (
    input.occurredAt &&
    digest !== catalog.digest &&
    catalog.entries.some((x) => x.lesson.item.id === topicId)
  ) {
    const pinned = await db.studyEdition.findUnique({ where: { digest } });
    if (pinned) {
      catalog = pinned.catalog as unknown as Catalog;
      if (isWordTopic(topicId)) catalog = await withWords(actor, catalog);
    }
  }
  const revision = catalog.entries.find((x) => x.lesson.item.id === topicId)
    ?.lesson.item.revision;
  // Reading opens the lesson. Practice needs only a named card, and opens only that one.
  const practisedCard = cardKinds.has(kind) && input.cardId ? {
    kind: "practice",
    receipt: { path: ["cardId"], equals: input.cardId },
  } : undefined;
  const canSubmit = isWordTopic(topicId) || (kind === "practice" && !!input.cardId) ||
    await db.studyEvent.findFirst({
      where: {
        ownerId,
        topicId,
        OR: [
          {
            kind: "complete",
            ...(cardKinds.has(kind)
              ? {}
              : { receipt: { path: ["revision"], equals: revision } }),
          },
          ...(practisedCard ? [practisedCard] : []),
        ],
      },
      select: { id: true },
    });
  if (input.replaces) {
    const [target, replaced] = await Promise.all([
      db.studyEvent.findUnique({
        where: { ownerId_id: { ownerId, id: input.replaces } },
      }),
      db.studyEvent.findFirst({
        where: {
          ownerId,
          topicId,
          kind: "recall",
          // A parallel retry of this same submission is not a conflict.
          id: { not: id },
          receipt: { path: ["replaces"], equals: input.replaces },
        },
        select: { id: true },
      }),
    ]);
    checkCorrection(
      input,
      target ? (target.receipt as unknown as Receipt) : undefined,
      !!replaced,
    );
  }
  const needed = catalog.entries.find((x) => x.lesson.item.id === topicId)
    ?.lesson.item.prerequisites;
  if (kind === "complete" && needed?.length) {
    const rows = await db.studyEvent.findMany({
      where: { ownerId, kind: "complete", topicId: { in: needed } },
      select: { receipt: true },
    });
    checkBefore(
      catalog,
      input,
      completedTopics(
        catalog.entries.map((e) => e.lesson.item),
        rows.map((r) => r.receipt as unknown as Receipt),
      ),
    );
  }
  const receipt = grade(catalog, input, !!canSubmit);
  // Own words, decks and built-in packs can be practised before any lesson is published.
  const edition = isDeckTopic(topicId) || isPackTopic(topicId) ? EMPTY.digest : digest;
  if (edition === EMPTY.digest)
    await db.studyEdition.createMany({
      data: [{ digest: edition, catalog: { ...EMPTY } }],
      skipDuplicates: true,
    });
  // The event and its immutable receipt are a single row, including on parallel retries.
  await db.studyEvent.createMany({
    data: [{ ownerId, id, topicId, kind, digest: edition, receipt }],
    skipDuplicates: true,
  });
  const saved = await db.studyEvent.findUniqueOrThrow({ where });
  return replay(saved.receipt as unknown as Receipt, input);
}

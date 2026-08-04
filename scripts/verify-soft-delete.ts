import "dotenv/config";
import { getDb, getDbUnfiltered } from "@/lib/db";
import { itemDetailInclude, liveNotes } from "@/lib/queries";
import { newId } from "@/lib/ids";

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}  (got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)})`);
}

async function main() {
  const db = getDb();
  const raw = getDbUnfiltered();

  const itemId = newId();
  const keptNoteId = newId();
  const goneNoteId = newId();
  const tagId = newId();

  await raw.item.create({
    data: {
      id: itemId,
      type: "document",
      title: "Soft delete probe",
      notes: {
        create: [
          { id: keptNoteId, content: {}, contentText: "kept note" },
          { id: goneNoteId, content: {}, contentText: "deleted note" },
        ],
      },
    },
  });
  await raw.tag.create({ data: { id: tagId, name: `probe-${tagId.slice(0, 8)}`, color: "#000" } });
  await raw.itemTag.create({ data: { itemId, tagId } });

  console.log("\n--- note soft-deleted ---");
  await raw.note.update({ where: { id: goneNoteId }, data: { deletedAt: new Date() } });

  check("findMany excludes deleted note",
    (await db.note.findMany({ where: { itemId } })).length, 1);

  check("count excludes deleted note",
    await db.note.count({ where: { itemId } }), 1);

  // extendedWhereUnique: does findUnique tolerate the injected non-unique field?
  check("findUnique returns null for deleted note",
    await db.note.findUnique({ where: { id: goneNoteId } }), null);

  check("findUnique still finds live note",
    (await db.note.findUnique({ where: { id: keptNoteId } }))?.contentText, "kept note");

  console.log("\n--- the documented gap: nested reads are NOT intercepted ---");
  const leaky = await db.item.findUnique({
    where: { id: itemId },
    include: { notes: true }, // deliberately unfiltered
  });
  check("BARE include leaks the deleted note (expected: 2)", leaky?.notes.length, 2);

  const safe = await db.item.findUnique({
    where: { id: itemId },
    include: { notes: liveNotes },
  });
  check("liveNotes helper filters it (expected: 1)", safe?.notes.length, 1);

  const detail = await db.item.findUnique({ where: { id: itemId }, include: itemDetailInclude });
  check("itemDetailInclude filters notes", detail?.notes.length, 1);

  console.log("\n--- item soft-deleted ---");
  await raw.item.update({ where: { id: itemId }, data: { deletedAt: new Date() } });

  check("findUnique hides deleted item", await db.item.findUnique({ where: { id: itemId } }), null);
  check("findMany hides deleted item",
    (await db.item.findMany({ where: { title: "Soft delete probe" } })).length, 0);
  check("unfiltered client still sees it",
    (await raw.item.findUnique({ where: { id: itemId } }))?.title, "Soft delete probe");

  console.log("\n--- restore keeps tags and notes (checklist requirement) ---");
  await raw.item.update({ where: { id: itemId }, data: { deletedAt: null } });
  const restored = await db.item.findUnique({ where: { id: itemId }, include: itemDetailInclude });
  check("item is back", restored?.title, "Soft delete probe");
  check("tag survived restore", restored?.tags.length, 1);
  check("live note survived restore", restored?.notes.length, 1);

  console.log("\n--- raw query must filter manually ---");
  const rawRows = await raw.$queryRaw<{ n: bigint }[]>`
    SELECT count(*) AS n FROM "Note" WHERE "itemId" = ${itemId} AND "deletedAt" IS NULL`;
  check("explicit raw filter works", Number(rawRows[0].n), 1);

  // cleanup
  await raw.itemTag.deleteMany({ where: { itemId } });
  await raw.tag.delete({ where: { id: tagId } });
  await raw.item.delete({ where: { id: itemId } });

  console.log(failures === 0 ? "\nAll soft-delete assertions passed.\n" : `\n${failures} FAILED\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main();

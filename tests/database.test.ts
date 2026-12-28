import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient, getDbUnfiltered } from "../lib/db";
import { makeCopy, readTables, studyTables, verifyBackup } from "../lib/study/backup";
import { exportFolder, openBackup, restoreAll } from "../lib/study/backup-files";
import { listScopes, type Code, type Scope } from "../lib/study/content";
import { previewImport } from "../lib/study/import";
import { lastImport, publishImport } from "../lib/study/import-store";
import { submission } from "../lib/study/logic";
import { savePersonal } from "../lib/study/personal-store";
import { catalogFor, historyFor, submit } from "../lib/study/store";
import { flush, lostAnswers, type Op } from "../lib/study/sync";
import type { Receipt } from "../lib/study/types";
import { requireRoom, setLock, usageFor, type Meter } from "../lib/study/usage";
import { startDatabase } from "./account/database";
import { blobBytes, blobDriver } from "../lib/storage/blob";
import { wordImageKey } from "../lib/storage/word-key";

// A real Postgres engine in memory. Never reads DATABASE_URL from outside.
const owner = "owner-test";
const actor = { demo: false as const, owner };
type Db = ReturnType<typeof createClient>;
const clients: Db[] = [];
async function library(id = owner) {
  const db = createClient(await startDatabase());
  clients.push(db);
  await db.user.create({ data: { id, email: id + "@example.test", name: id, emailVerified: true } });
  return db;
}
const point = (db: Db) => {
  (globalThis as unknown as { base: Db }).base = db;
};
const work = mkdtempSync(path.join(tmpdir(), "study-hub-test-"));
let db: Db;
before(async () => {
  db = await library();
  point(db);
  assert.equal(getDbUnfiltered(), db);
});
after(async () => {
  await Promise.all(clients.map((c) => c.$disconnect()));
  rmSync(work, { recursive: true, force: true });
  // The in-memory servers keep listening.
  setImmediate(() => process.exit());
});

// The app reads with several connections at once, and a busy machine splits a statement in two packets.
test("DB thử · Lệnh bị cắt thành hai gói không lẫn với lệnh của kết nối khác", async () => {
  const url = await startDatabase();
  const other = createClient(url);
  clients.push(other);
  await other.$queryRaw`SELECT 1`;
  const message = (type: string, body: Buffer) => {
    const head = Buffer.alloc(5);
    head.write(type);
    head.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([head, body]);
  };
  const socket = connect(Number(new URL(url).port), "127.0.0.1");
  let reply = "";
  socket.on("data", (d) => (reply += d.toString("latin1")));
  const until = async (done: () => boolean) => {
    for (let i = 0; i < 200 && !done(); i++) await sleep(25);
    assert.ok(done(), reply);
  };
  const who = Buffer.from("user\0postgres\0database\0postgres\0\0");
  const start = Buffer.alloc(8);
  start.writeInt32BE(who.length + 8, 0);
  start.writeInt32BE(196608, 4);
  socket.write(Buffer.concat([start, who]));
  await until(() => reply.endsWith("I"));
  reply = "";
  socket.write(message("P", Buffer.from("\0SELECT $1::text\0\0\0")));
  await until(() => reply.startsWith("1"));
  const second = other.$queryRaw<{ a: string; b: string }[]>`SELECT ${"b"}::text AS a, ${"c"}::text AS b`;
  second.catch(() => undefined);
  await sleep(200);
  socket.write(
    Buffer.concat([
      message("B", Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 97, 0, 0])),
      message("E", Buffer.alloc(5)),
      message("S", Buffer.alloc(0)),
    ]),
  );
  await until(() => reply.endsWith("I"));
  socket.destroy();
  assert.doesNotMatch(reply, /08P01/);
  assert.deepEqual(await second, [{ a: "b", b: "c" }]);
});

/* TC-05 */
const examples = path.resolve(process.env.STUDY_CONTENT_ROOT || "../kowledge-base", "examples");
const fifo: Scope[] = [{ folder: "examples", track: "FIFO", level: "Demo" }];
const copyContent = (name: string) => {
  const root = path.join(work, name);
  cpSync(examples, path.join(root, "examples"), { recursive: true });
  return root;
};
const edit = (root: string, file: string, change: (s: string) => string) => {
  const full = path.join(root, "examples", file);
  const before = readFileSync(full, "utf8");
  const next = change(before);
  assert.notEqual(next, before, "fixture " + file);
  writeFileSync(full, next);
};
const look = async (root: string, commit = "c1") =>
  previewImport(root, fifo, await lastImport(db, owner), commit);
const pointer = async () => (await db.studyPointer.findUnique({ where: { id: "main" } }))?.digest;

test("TC-05 · Lần đầu 5 mới, lần sau 0 mới, đổi tên tệp không đổi bài", async () => {
  const root = copyContent("first");
  const first = await look(root);
  assert.deepEqual(first.issues, []);
  assert.equal(first.counts.new, 5);
  // Looking writes nothing, and a wrong code publishes nothing.
  await assert.rejects(publishImport(db, owner, first, "sai"), /STALE/);
  assert.equal(await db.studyDoc.count(), 0);
  assert.deepEqual(await publishImport(db, owner, first, first.batch), { state: "published", version: 1 });
  // The first answer was lost: same command, no second publication.
  assert.equal((await publishImport(db, owner, first, first.batch)).state, "known");

  const again = await look(root);
  assert.deepEqual([again.counts.new, again.counts.changed, again.counts.same], [0, 0, 5]);
  assert.equal((await publishImport(db, owner, again, again.batch)).state, "same");
  const digest = await pointer();

  renameSync(path.join(root, "examples/topic-queue.md"), path.join(root, "examples/a-queue.md"));
  const moved = await look(root);
  assert.deepEqual([moved.counts.new, moved.counts.moved, moved.counts.same], [0, 1, 4]);
  assert.equal((await publishImport(db, owner, moved, moved.batch)).version, 2);
  assert.equal(await pointer(), digest);
});

test("TC-05 · Từng lỗi có đúng mã, không lỗi nào đổi kho đang học", async () => {
  const digest = await pointer();
  const cases: [string, string, (s: string) => string, Code][] = [
    ["thiếu title", "topic-queue.md", (s) => s.replace(/title: .*\n/, ""), "REQUIRED"],
    ["trùng ID", "vocab-enqueue.md", (s) => s.replace('"vocab-enqueue"', '"topic-queue"'), "DUPLICATE_ID"],
    ["tham chiếu vắng", "quiz-first.md", (s) => s.replace('topicId: "topic-queue"', 'topicId: "topic-none"'), "REF"],
    ["tự trỏ", "topic-queue.md", (s) => s.replace("prerequisites: []", 'prerequisites: ["topic-queue"]'), "CYCLE"],
    ["đảo thứ tự", "path-queue.md", (s) => s.replace('"topic-queue","vocab-enqueue"', '"vocab-enqueue","topic-queue"'), "ORDER"],
    ["sửa thân cùng version", "topic-queue.md", (s) => s + "\nThêm một câu.\n", "VERSION"],
    ["schema lạ", "topic-queue.md", (s) => s.replace("schemaVersion: 1", "schemaVersion: 2"), "SCHEMA"],
    ["khóa lạ", "topic-queue.md", (s) => s.replace("minutes: 10", "minutes: 10\nminute: 10"), "FORMAT"],
    ["YAML hỏng", "topic-queue.md", (s) => s.replace("version: 1", "version: 1\nversion: 1"), "FORMAT"],
    ["giá trị sai", "topic-queue.md", (s) => s.replace("minutes: 10", "minutes: 0"), "VALUE"],
    ["đổi loại", "lab-trace.md", (s) => s.replace(/kind: "lab"/, 'kind: "topic"').replace(/topicId.*\nsteps.*\nchecks.*\n/, 'prerequisites: []\ngoalKeys: []\n'), "KIND"],
  ];
  for (const [i, [name, file, change, code]] of cases.entries()) {
    const root = copyContent("error-" + i);
    edit(root, file, change);
    const preview = await look(root);
    const found = preview.issues.filter((x) => x.level === "error").map((x) => x.code);
    assert.ok(found.includes(code), `${name}: ${found}`);
    assert.equal(preview.catalog, undefined, name);
    await assert.rejects(publishImport(db, owner, preview, preview.batch), /Lô còn lỗi/, name);
  }
  // A → B → A across two files, reported once.
  const root = copyContent("cycle");
  const topic = readFileSync(path.join(root, "examples/topic-queue.md"), "utf8");
  writeFileSync(
    path.join(root, "examples/topic-b.md"),
    topic.replace('id: "topic-queue"', 'id: "topic-b"').replace("prerequisites: []", 'prerequisites: ["topic-queue"]'),
  );
  edit(root, "topic-queue.md", (s) =>
    s.replace("prerequisites: []", 'prerequisites: ["topic-b"]').replace("version: 1\ntitle", "version: 2\ntitle"));
  const cycles = (await look(root)).issues.filter((i) => i.code === "CYCLE");
  assert.equal(cycles.length, 1);
  assert.match(cycles[0].hint, /topic-b.*topic-queue|topic-queue.*topic-b/);
  assert.equal(await pointer(), digest);
  assert.equal(await db.studyDoc.count(), 2);
});

test("TC-05 · Tăng version giữ điểm cũ, xem trước cũ báo STALE, tệp mất không ẩn bài, retired mới ẩn", async () => {
  const at = async (kind: "complete" | "quiz", response?: string) =>
    submit(actor, submission.parse({
      id: randomUUID(), topicId: "topic-queue", digest: (await catalogFor(actor)).digest, kind, ...(response ? { response } : {}),
    }));
  await at("complete");
  const old = await at("quiz", "A");
  assert.equal(old.correct, true);

  const root = copyContent("next");
  edit(root, "quiz-first.md", (s) =>
    s.replace("version: 1\ntitle", "version: 2\ntitle").replace('answer: "A"', 'answer: "B"'));
  const mine = await look(root);
  assert.equal(mine.counts.changed, 1);
  // Someone else publishes first.
  const other = await look(root, "c2");
  assert.equal((await publishImport(db, owner, other, other.batch)).state, "published");
  await assert.rejects(publishImport(db, owner, mine, mine.batch), /STALE/);
  assert.equal((await at("quiz", "A")).correct, false);
  assert.deepEqual((await historyFor(actor)).find((e) => e.id === old.id), old);

  rmSync(path.join(root, "examples/lab-trace.md"));
  const lost = await look(root, "c3");
  assert.deepEqual(lost.issues.map((i) => [i.code, i.level]), [["MISSING_FILE", "warning"]]);
  assert.equal(lost.catalog?.entries[0].lesson.labs?.length, 1);

  // Hiding is a new version, and it is refused while a path still uses the lesson.
  const hidden = copyContent("retired");
  edit(hidden, "quiz-first.md", (s) =>
    s.replace("version: 1\ntitle", "version: 3\ntitle").replace('"published"', '"retired"'));
  assert.ok((await look(hidden, "c4")).issues.some((i) => i.code === "REF" && i.id === "path-queue"));
  edit(hidden, "path-queue.md", (s) =>
    s.replace("version: 1\ntitle", "version: 2\ntitle").replace('"quiz-first",', ""));
  const hide = await look(hidden, "c4");
  assert.deepEqual([hide.counts.hidden, hide.counts.changed], [1, 1]);
  await publishImport(db, owner, hide, hide.batch);
  assert.equal((await catalogFor(actor)).entries[0].lesson.question, undefined);
  assert.equal((await historyFor(actor)).length, 3);
});

test("TC-05 · HSK 1 có 27 hồ sơ nháp nên công bố 0, bản sao đã duyệt nhập một mốc không chạm mốc khác", async () => {
  const source = path.dirname(examples);
  const two = ["content/languages/zh/hsk/01", "content/languages/en/ielts/to-3.5"];
  // Copies made only for this test, so it does not depend on what the owner has published.
  const copyAs = (status: "draft" | "published") => {
    const root = path.join(work, "all-" + status);
    for (const folder of [...two, "chinese", "english/ielts/to-3.5"])
      cpSync(path.join(source, folder), path.join(root, folder), { recursive: true });
    for (const folder of two)
      for (const file of readdirSync(path.join(root, folder))) {
        const full = path.join(root, folder, file);
        writeFileSync(full, readFileSync(full, "utf8").replace(/^status: "(draft|published)"/m, `status: "${status}"`));
      }
    return root;
  };
  const drafts = copyAs("draft");
  const one = listScopes(drafts, false).filter((s) => s.folder === two[0]);
  const draft = previewImport(drafts, one, undefined, "c1");
  assert.equal(draft.drafts, 27);
  assert.equal(draft.records.length, 0);
  assert.equal(draft.materials, 24);
  assert.deepEqual(draft.issues, []);

  const root = copyAs("published");
  const both = listScopes(root, false);
  assert.equal(both.length, 2);
  const [ielts, hsk] = [both.filter((s) => s.track === "IELTS"), both.filter((s) => s.track === "HSK")];
  const state = (p: ReturnType<typeof previewImport>, version: number) => ({
    version,
    value: { batch: p.batch, commit: p.commit, scope: p.scope, catalog: "", counts: p.counts, records: p.records },
  });
  const first = previewImport(root, hsk, undefined, "c1");
  assert.equal(first.counts.new, 27);
  const second = previewImport(root, ielts, state(first, 1), "c1");
  assert.deepEqual(second.issues, []);
  assert.equal(second.records.length, first.records.length + second.counts.new);
  const lesson = second.catalog!.entries.find((e) => e.lesson.item.id === "topic-en-ielts-to-3-5-01")!;
  assert.ok(lesson.sheet && lesson.lesson.academic && lesson.lesson.general);
  assert.equal(previewImport(root, both, state(second, 2), "c1").counts.same, second.records.length);

  // A change in an attached file needs a new version, and keeps the answers and both branches.
  const branch = path.join(root, "english/ielts/to-3.5/general-training/01.md");
  writeFileSync(branch, readFileSync(branch, "utf8") + "\nMột câu mới.\n");
  const changed = previewImport(root, ielts, state(second, 2), "c2");
  assert.deepEqual(changed.issues.map((i) => i.code), ["VERSION"]);
  const topic = path.join(root, "content/languages/en/ielts/to-3.5/topic-en-ielts-to-3-5-01.md");
  writeFileSync(topic, readFileSync(topic, "utf8").replace("\nversion: 1\n", "\nversion: 2\n"));
  const raised = previewImport(root, ielts, state(second, 2), "c2");
  assert.deepEqual([raised.issues.length, raised.counts.changed], [0, 1]);
  const after = raised.catalog!.entries.find((e) => e.lesson.item.id === "topic-en-ielts-to-3-5-01")!;
  assert.match(after.lesson.general!, /Một câu mới/);
  assert.equal(after.sheet, lesson.sheet);
});

/* TC-03 */
const disk = (root: string) => ({
  async read(key: string) {
    const full = path.join(root, key);
    return existsSync(full) ? new Response(readFileSync(full)).body : null;
  },
  async write(key: string, data: Uint8Array) {
    mkdirSync(path.dirname(path.join(root, key)), { recursive: true });
    writeFileSync(path.join(root, key), data, { flag: "wx" });
  },
});
const store = path.join(work, "store");
const copy = path.join(work, "copy");
test("Blob · Cộng đủ các trang, từ chối đường dẫn ngoài kho ảnh", async () => {
  assert.equal(await blobBytes(async ({ cursor }) => cursor
    ? { blobs: [{ size: 100 }], hasMore: false }
    : { blobs: [{ size: 250 }, { size: 75 }], hasMore: true, cursor: "next" }), 425);
  await assert.rejects(blobBytes(async () => ({ blobs: [], hasMore: true })), /Thiếu/);
  await assert.rejects(blobDriver.read("items/report.pdf"), /từ vựng/);
  await assert.rejects(blobDriver.write("study-words/../bad.webp", Buffer.alloc(4)), /từ vựng/);
  assert.throws(() => wordImageKey("a/b", randomUUID()), /không hợp lệ/);
});

test("Ảnh từ vựng · Sao lưu đầy đủ và khôi phục sang chủ mới", async () => {
  const src = await library();
  const target = await library("new-owner");
  const id = randomUUID();
  const url = "/api/study/image/" + id;
  const data = Buffer.from("test webp bytes");
  const files = disk(path.join(work, "word-source"));
  const restored = disk(path.join(work, "word-target"));
  await files.write(wordImageKey(owner, id), data);
  point(src);
  try {
    await savePersonal(actor, {
      op: "words", id: randomUUID(),
      rows: [{ key: randomUUID(), value: { lang: "en", term: "apple", meaning: "táo", imageUrl: url } }],
    });
  } finally {
    point(db);
  }
  const dir = path.join(work, "images");
  const manifest = await exportFolder(src, owner, dir, files);
  assert.ok(manifest.files.some((f) => f.path === "files/" + wordImageKey(owner, id)));
  const source = await openBackup(dir);
  const { rows } = await verifyBackup(source);
  assert.deepEqual(makeCopy(rows, false).manifest.missing, [wordImageKey(owner, id)]);
  await restoreAll(target, "new-owner", source, manifest, rows, restored);
  assert.equal(await restored.read(wordImageKey(owner, id)), null);
  const body = await restored.read(wordImageKey("new-owner", id));
  assert.deepEqual(Buffer.from(await new Response(body).arrayBuffer()), data);
  const word = await target.studyDoc.findFirstOrThrow({ where: { ownerId: "new-owner" } });
  assert.equal((word.doc as { value: { imageUrl: string } }).value.imageUrl, url);
});
async function fill() {
  await disk(store).write("items/a.pdf", Buffer.from([0, 255, 10, 13, 128]));
  const [item, gone, tag, shelf] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  await db.item.create({ data: { id: item, type: "document", title: "Tài liệu", storageKey: "items/a.pdf", size: 5, meta: { a: [1, null] } } });
  await db.item.create({ data: { id: gone, type: "note", title: "Đã xóa mềm", deletedAt: new Date() } });
  await db.tag.create({ data: { id: tag, name: "từ", color: "red" } });
  await db.itemTag.create({ data: { itemId: item, tagId: tag } });
  await db.collection.create({ data: { id: shelf, name: "Kệ" } });
  await db.collectionItem.create({ data: { collectionId: shelf, itemId: item, order: 2 } });
  await db.note.create({ data: { id: randomUUID(), itemId: item, content: { type: "doc" }, contentText: "Ghi chú có dấu" } });
  await db.note.create({ data: { id: randomUUID(), itemId: gone, content: {}, anchor: { page: 3 }, deletedAt: new Date() } });
  await db.board.create({ data: { id: randomUUID(), itemId: item, nodes: [{ id: "n" }] } });
  await db.session.create({ data: { id: "s", userId: owner, token: "BI-MAT-PHIEN", expiresAt: new Date(Date.now() + 1e6) } });
  await db.account.create({ data: { id: "a", userId: owner, accountId: owner, providerId: "credential", password: "BI-MAT-MAT-KHAU" } });
  await savePersonal(actor, {
    op: "words", id: randomUUID(),
    rows: [{ key: randomUUID(), value: { lang: "en", term: "bank", meaning: "ngân hàng" } }],
  });
  await savePersonal(actor, {
    op: "note", id: randomUUID(), baseVersion: 0, key: randomUUID(),
    value: { title: "Một", body: "Nội dung", tags: [], pinned: false, links: [] },
  });
}
const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();

test("TC-03 · Xuất rồi khôi phục vào kho trống khớp mọi bảng, không có phiên hay mật khẩu", async () => {
  await fill();
  await db.readingState.create({data:{ownerId:owner,key:"lesson:topic-queue",title:"Bài thử",favorite:true,section:"nghe",fraction:0.4}});
  const manifest = await exportFolder(db, owner, copy, disk(store));
  assert.equal(existsSync(copy + ".incomplete"), false);
  const everything = manifest.files.map((f) => readFileSync(path.join(copy, f.path), "utf8")).join();
  assert.doesNotMatch(everything + JSON.stringify(manifest), /BI-MAT|@example\.test/);
  assert.ok(manifest.files.some((f) => f.path.startsWith("markdown/examples/")));
  // An existing copy is never replaced.
  await assert.rejects(exportFolder(db, owner, copy, disk(store)), /không ghi đè/);

  const target = await library("owner-new");
  const source = await openBackup(copy);
  const { rows } = await verifyBackup(source);
  const newStore = path.join(work, "store-new");
  const start = Date.now();
  await restoreAll(target, "owner-new", source, manifest, rows, disk(newStore));
  const reading = await target.readingState.findFirstOrThrow({where:{ownerId:"owner-new"}});
  assert.deepEqual([reading.favorite,reading.section,reading.fraction],[true,"nghe",0.4]);
  console.log(`Khôi phục ${manifest.files.length} tệp trong ${Date.now() - start} ms`);
  const [from, to] = [await readTables(db, owner), await readTables(target, "owner-new")];
  const plain = (v: unknown) => JSON.parse(JSON.stringify(v).replaceAll('"owner-new"', '"owner-test"'));
  const sorted = (list: object[] = []) => list.map((r) => JSON.stringify(Object.entries(r).sort())).sort();
  for (const name of Object.keys(from) as (keyof typeof from)[])
    assert.deepEqual(sorted(plain(to[name])), sorted(plain(from[name])), name);
  assert.equal(await target.session.count(), 0);
  assert.equal(await target.item.count({ where: { deletedAt: { not: null } } }), 1);
  assert.deepEqual(readFileSync(path.join(newStore, "items/a.pdf")), readFileSync(path.join(store, "items/a.pdf")));
  // Only an empty library is written to.
  await assert.rejects(restoreAll(target, "owner-new", source, manifest, rows, disk(newStore)), /đã có dữ liệu/);
});

test("TC-03 · Bản thiếu tệp hoặc đổi một byte bị chặn trước khi ghi", async () => {
  const target = await library();
  const damaged = async (name: string, change: (root: string) => void) => {
    const root = path.join(work, name);
    cpSync(copy, root, { recursive: true });
    change(root);
    return openBackup(root).then(verifyBackup);
  };
  await assert.rejects(damaged("no-file", (r) => rmSync(path.join(r, "files/items/a.pdf"))), /Thiếu tệp/);
  await assert.rejects(damaged("no-note", (r) => rmSync(path.join(r, "tables/Note.json"))), /Thiếu tệp/);
  await assert.rejects(damaged("byte", (r) => {
    const f = path.join(r, "files/items/a.pdf");
    const bytes = readFileSync(f);
    bytes[0] ^= 1;
    writeFileSync(f, bytes);
  }), /đã bị đổi/);
  await assert.rejects(damaged("extra", (r) => writeFileSync(path.join(r, "la.txt"), "x")), /ngoài manifest/);
  await assert.rejects(damaged("version", (r) => {
    const f = path.join(r, "manifest.json");
    writeFileSync(f, readFileSync(f, "utf8").replace('"schemaVersion": 1', '"schemaVersion": 9'));
  }), /phiên bản khác/);
  await assert.rejects(damaged("x.incomplete", () => {}), /chưa hoàn tất/);
  // A lost upload stops the export and leaves the good copy alone.
  await assert.rejects(exportFolder(db, owner, path.join(work, "part"), disk(path.join(work, "empty"))), /Thiếu 1 tệp/);
  assert.equal(existsSync(path.join(work, "part")), false);
  assert.equal(await target.item.count(), 0);

  // The file saved in the app is restored by the same rules. A demo copy is refused.
  const single = path.join(work, "copy.json");
  const save = (demo: boolean, rows: Awaited<ReturnType<typeof readTables>>) =>
    writeFileSync(single, JSON.stringify(makeCopy(rows, demo)));
  const study = await readTables(db, owner, studyTables);
  save(true, study);
  let source = await openBackup(single);
  let good = await verifyBackup(source);
  await assert.rejects(restoreAll(target, owner, source, good.manifest, good.rows, disk(store)), /kho thử/);
  // Older study exports have no ReadingState table.
  delete study.ReadingState;
  save(false, study);
  source = await openBackup(single);
  good = await verifyBackup(source);
  await restoreAll(target, owner, source, good.manifest, good.rows, disk(store));
  assert.equal(await target.readingState.count(), 0);
  assert.deepEqual(ids(await target.studyEvent.findMany()), ids(await db.studyEvent.findMany()));
});

/* TC-17 */
test("TC-17 · Ngắt sau 4 biên nhận, khôi phục bản sao cũ, phát lại đủ 10 mã", async () => {
  const { digest } = await catalogFor(actor);
  const before = await historyFor(actor);
  const drill = path.join(work, "drill");
  const manifest = await exportFolder(db, owner, drill, disk(store));
  const queue = new Map<string, Op>();
  const outbox = { all: async () => [...queue.values()], put: async (op: Op) => void queue.set(op.id, op) };
  const start = Date.parse("2026-12-20T01:00:00Z");
  for (let seq = 1; seq <= 10; ++seq) {
    const id = randomUUID();
    const body = submission.parse({
      id, topicId: "topic-queue", digest, kind: "recall",
      response: seq % 3 ? "remember" : "forget", occurredAt: new Date(start + seq * 60_000).toISOString(),
    });
    queue.set(id, { id, body, seq, state: "pending", tries: 0 });
  }
  const all = [...queue.keys()].sort();
  // What the machine keeps: confirmed receipts leave the queue and join its own history.
  let kept: Receipt[] = before;
  let acks = 0;
  const send = async (op: Op) => {
    if (acks === 4) throw Object.assign(Error("mất máy chủ"), { status: 503 });
    const receipt = await submit(actor, op.body);
    queue.delete(op.id);
    kept = [receipt, ...kept];
    ++acks;
  };
  assert.equal((await flush(outbox, send)).state, "wait");
  assert.equal(queue.size, 6);

  // The server is replaced by a copy from before those four answers.
  const next = await library();
  const source = await openBackup(drill);
  const clock = Date.now();
  await restoreAll(next, owner, source, manifest, (await verifyBackup(source)).rows, disk(path.join(work, "drill-store")));
  point(next);
  try {
    const fresh = await historyFor(actor);
    assert.equal(fresh.length, before.length);
    const lost = lostAnswers(kept, fresh);
    assert.equal(lost.length, 4);
    let seq = 10;
    for (const body of lost) queue.set(body.id, { id: body.id, body, seq: ++seq, state: "pending", tries: 0 });
    acks = -100;
    assert.equal((await flush(outbox, send, { manual: true })).state, "done");
    console.log(`Diễn tập khôi phục và phát lại mất ${Date.now() - clock} ms`);
    const now = await historyFor(actor);
    assert.deepEqual(ids(now.filter((e) => !before.some((b) => b.id === e.id))), all);
    assert.equal(now.length, before.length + 10);
    assert.deepEqual(lostAnswers(kept, now), []);
    // Sending all of them once more adds nothing.
    for (const e of now.filter((e) => all.includes(e.id))) await submit(actor, submission.parse(lostAnswers([e], [])[0]));
    assert.equal(await next.studyEvent.count(), before.length + 10);
  } finally {
    point(db);
  }
});

/* TC-04 */
test("TC-04 · 80% dừng việc phụ, 95% khóa, mất số đo vẫn khóa, chỉ chủ mở lại được", async () => {
  let share: number | undefined = 0.5;
  const meter: Meter = async () =>
    share === undefined ? undefined : { used: share * 100, limit: 100, at: new Date().toISOString() };
  const write = (extra = false) => requireRoom(actor, "db", extra, meter);
  await write(true);
  share = 0.8;
  await write();
  await assert.rejects(write(true), { status: 423 });
  assert.equal((await usageFor(actor, meter)).db.level, "tight");
  share = 0.95;
  await assert.rejects(write(), { status: 423 });
  // Lower again, or a new period: still locked.
  share = 0.1;
  await assert.rejects(write(), { status: 423 });
  share = undefined;
  await assert.rejects(write(), { status: 423 });
  await assert.rejects(setLock(actor, "db", false, meter), /Không đọc được số đo/);
  share = 1;
  await assert.rejects(setLock(actor, "db", false, meter), /100%/);
  share = 0.2;
  assert.equal((await setLock(actor, "db", false, meter)).db.level, "ok");
  await write(true);
  // Losing the number locks by itself, and coming back does not unlock.
  share = undefined;
  await assert.rejects(write(), { status: 423 });
  share = 0.2;
  await assert.rejects(write(), { status: 423 });
  // The other service was never touched, and an unknown limit means off.
  assert.equal((await usageFor(actor, meter)).files.level, "ok");
  delete process.env.STUDY_FILES_LIMIT_MB;
  await assert.rejects(requireRoom(actor, "files"), { status: 423 });

  // A locked server keeps the queue as it is.
  const op: Op = { id: randomUUID(), seq: 1, state: "pending", tries: 0, body: { id: "", topicId: "topic-queue", digest: "", kind: "complete" } };
  let kept = op;
  const result = await flush(
    { all: async () => [kept], put: async (o) => void (kept = o) },
    () => write(),
  );
  assert.deepEqual(result, { state: "stop", status: 423 });
  assert.deepEqual([kept.state, kept.tries], ["pending", 0]);
});

test("Kho kiến thức · chỉ bài đã duyệt vào tài khoản, bản nháp mới giữ bản đang học", async () => {
  const isolated = await library();
  const root = path.join(work, "knowledge");
  const folder = path.join(root, "content/knowledge/nghe-thuat/nhiep-anh");
  mkdirSync(folder, { recursive: true });
  const template = readFileSync(path.resolve(examples, "../templates/knowledge.md"), "utf8");
  const file = path.join(folder, "topic-bo-cuc.md");
  const article = template.replace("topic-linh-vuc-ten-bai", "topic-bo-cuc")
    .replace("Tên lĩnh vực", "Nhiếp ảnh").replaceAll("Tên kiến thức", "Bố cục");
  writeFileSync(file, article.replace('status: "draft"', 'status: "published"'));
  writeFileSync(path.join(folder, "topic-mau.md"), article.replace("topic-bo-cuc", "topic-mau"));
  const scopes = listScopes(root, false);
  const first = previewImport(root, scopes, undefined, "v1");
  assert.deepEqual([first.counts.new, first.drafts], [1, 1]);
  await publishImport(isolated, owner, first, first.batch);
  point(isolated);
  try {
    const active = await catalogFor(actor);
    assert.equal(active.entries.length, 1);
    const { item } = active.entries[0].lesson;
    assert.deepEqual([item.track, item.level, item.title], ["Kiến thức", "Nhiếp ảnh", "Bố cục"]);
    writeFileSync(file, article.replace("version: 1", "version: 2") + "\nBản thử mới.");
    const next = previewImport(root, scopes, await lastImport(isolated, owner), "v2");
    assert.equal(next.catalog?.digest, active.digest);
    assert.equal((await publishImport(isolated, owner, next, next.batch)).state, "same");
    assert.equal((await catalogFor(actor)).digest, active.digest);
  } finally {
    point(db);
  }
});

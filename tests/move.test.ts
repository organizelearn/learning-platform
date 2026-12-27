import { after, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { openLibrary } from "../desktop/library.mjs";
import { openMove } from "../desktop/move.mjs";
import { createClient } from "../lib/db";
import { readTables, verifyBackup } from "../lib/study/backup";
import { exportFolder, openBackup, restoreAll } from "../lib/study/backup-files";
import { checkItem, cleanLibrary, libraryTables, moveInput, openObject, readLibrary, removeItem } from "../lib/study/library-move";
import { savePersonal } from "../lib/study/personal-store";
import { startDatabase } from "./account/database";

const owner = "owner-move";
type Db = ReturnType<typeof createClient>;
const clients: Db[] = [];
const work = mkdtempSync(path.join(tmpdir(), "study-move-"));
after(async () => {
  await Promise.all(clients.map((c) => c.$disconnect()));
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  setImmediate(() => process.exit());
});
async function database() {
  const db = createClient(await startDatabase());
  clients.push(db);
  await db.user.create({ data: { id: owner, email: "chu@example.test", name: "chu", emailVerified: true } });
  (globalThis as unknown as { base: Db }).base = db;
  return db;
}
function disk(root: string) {
  const broken = new Set<string>();
  const at = (key: string) => path.join(root, key);
  return {
    broken, at,
    read: async (key: string) => (existsSync(at(key)) ? (new Response(readFileSync(at(key))).body as ReadableStream) : null),
    async write(key: string, data: Uint8Array) {
      mkdirSync(path.dirname(at(key)), { recursive: true });
      writeFileSync(at(key), data);
    },
    async delete(key: string) {
      if (broken.has(key)) throw Error("kho tệp từ chối");
      rmSync(at(key), { force: true });
    },
  };
}
const id = Object.fromEntries(["pdf", "twin", "image", "video", "link", "note", "board", "trash", "book", "lost"].map((n) => [n, randomUUID()]));
const tag = { a: randomUUID(), b: randomUUID(), old: randomUUID() }, shelf = { a: randomUUID(), b: randomUUID(), empty: randomUUID() };
const bytes = (n: number, seed: number) => Uint8Array.from({ length: n }, (_, i) => (i * 7 + seed) % 256);
async function fill(db: Db, store: ReturnType<typeof disk>) {
  const file = async (name: string, ext: string, data: object, size: number, seed: number) => {
    const storageKey = `items/${id[name]}.${ext}`;
    await store.write(storageKey, bytes(size, seed));
    await db.item.create({ data: { id: id[name], title: name, type: "document", storageKey, size, ...data } as never });
  };
  await file("pdf", "pdf", { title: "Giáo trình: tập 1/2", progressCurrent: 3, progressTotal: 10, favorite: true, description: "Mô tả", archivedAt: new Date() }, 5000, 1);
  await file("twin", "pdf", { title: "Giáo trình: tập 1/2" }, 5000, 1);
  await file("image", "png", { type: "image", title: "Hình" }, 700, 2);
  await store.write(`items/${id.image}.png.thumb.webp`, bytes(50, 3));
  await file("video", "mp4", { type: "video", title: "CON", progressCurrent: 61, progressTotal: 100 }, 90_000, 4);
  await file("trash", "txt", { title: "Đã bỏ", deletedAt: new Date() }, 30, 5);
  await db.item.create({ data: { id: id.lost, type: "document", title: "Mất tệp", storageKey: `items/${id.lost}.pdf`, size: 9 } });
  await db.item.create({ data: { id: id.link, type: "video", title: "Liên kết", url: "https://example.org/v" } });
  await db.item.create({ data: { id: id.note, type: "note", title: "Ghi chú rời" } });
  await db.item.create({ data: { id: id.book, type: "book", title: "Sách giấy", meta: { isbn: "123" }, progressCurrent: 20, progressTotal: 200 } });
  await db.item.create({ data: { id: id.board, type: "board", title: "Sơ đồ" } });
  await db.board.create({ data: { id: randomUUID(), itemId: id.board, nodes: [{ id: "n", type: "imageNode", position: { x: 1, y: 2 }, data: { label: "h", url: "/api/files/" + id.image } }, { id: "m", position: { x: 0, y: 0 }, data: { label: "m" } }], edges: [{ id: "e", source: "n", target: "m" }] } });
  const rich = (t: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", marks: [{ type: "bold" }], text: t }] }] });
  await db.note.create({ data: { id: randomUUID(), itemId: id.pdf, content: rich("trang ba"), contentText: "trang ba", anchor: { page: 3, text: "abc", rects: [] } } });
  await db.note.create({ data: { id: randomUUID(), itemId: id.pdf, content: rich("đã xóa"), contentText: "đã xóa", deletedAt: new Date() } });
  await db.note.create({ data: { id: randomUUID(), itemId: id.note, content: rich("nội dung"), contentText: "nội dung" } });
  await db.tag.createMany({ data: [{ id: tag.a, name: "ôn thi", color: "#111111" }, { id: tag.b, name: "kho", color: "#222222" }, { id: tag.old, name: "cũ", color: "#333333", deletedAt: new Date() }] });
  await db.itemTag.createMany({ data: [{ itemId: id.pdf, tagId: tag.a }, { itemId: id.pdf, tagId: tag.old }, { itemId: id.lost, tagId: tag.b }, { itemId: id.link, tagId: tag.b }] });
  await db.collection.createMany({ data: [{ id: shelf.a, name: "Kệ", description: "mô tả kệ" }, { id: shelf.b, name: "Kệ còn dùng" }, { id: shelf.empty, name: "Rỗng" }] });
  await db.collectionItem.createMany({ data: [{ collectionId: shelf.a, itemId: id.video, order: 0 }, { collectionId: shelf.a, itemId: id.pdf, order: 1 }, { collectionId: shelf.a, itemId: id.link, order: 2 }, { collectionId: shelf.b, itemId: id.lost, order: 0 }, { collectionId: shelf.b, itemId: id.pdf, order: 1 }] });
  await savePersonal({ demo: false, owner }, { op: "words", id: randomUUID(), rows: [{ key: randomUUID(), value: { lang: "en", term: "bank", meaning: "ngân hàng" } }] });
}

type Hooks = { file?: (id: string, r: Response) => Response | Promise<Response>; off?: boolean; asks: string[] };
/** The same answers as app/api/library-move, without the session. */
function wire(db: Db, store: ReturnType<typeof disk>, hooks: Hooks) {
  const answer = async (work: () => Promise<unknown>) => {
    try {
      return { status: 200, body: JSON.parse(JSON.stringify((await work()) ?? null)) };
    } catch (e) {
      const { status, message } = e as { status?: number; message: string };
      if (!status) throw e;
      return { status, body: { error: message } };
    }
  };
  return {
    ask: async (query: string, body?: unknown) => {
      if (hooks.off) throw Error("offline");
      hooks.asks.push(body ? (body as { op: string }).op : query);
      if (body) return answer(() => cleanLibrary(db, store, moveInput.parse(body)));
      if (query) return answer(() => checkItem(db, store, decodeURIComponent(query.slice(7))));
      return answer(async () => ({ owner, ...(await readLibrary(db)) }));
    },
    download: async (query: string) => {
      const key = decodeURIComponent(query.slice(6));
      try {
        const reply = new Response(await openObject(db, store, key));
        return hooks.file ? hooks.file(key, reply) : reply;
      } catch (e) {
        return new Response(null, { status: (e as { status: number }).status });
      }
    },
  };
}
async function setup(t: TestContext) {
  const name = randomUUID().slice(0, 8);
  const db = await database();
  const store = disk(path.join(work, name, "store"));
  await fill(db, store);
  const root = path.join(work, name, "Thư viện");
  mkdirSync(root, { recursive: true });
  const hooks: Hooks = { asks: [] };
  let library = await openLibrary(root, { create: true });
  let move = await openMove(library, wire(db, store, hooks));
  t.after(async () => {
    await move.close();
    await library.close();
  });
  const again = async () => {
    await move.close();
    await library.close();
    library = await openLibrary(root);
    move = await openMove(library, wire(db, store, hooks));
  };
  const states = async () => Object.fromEntries((await move.plan()).rows.map((r: { id: string; state: string }) => [Object.keys(id).find((k) => id[k] === r.id), r.state]));
  const files = (dir = ""): string[] => readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.name === ".study-hub" ? [] : e.isDirectory() ? files(path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)])).sort();
  return { db, store, root, hooks, again, states, files, get move() { return move; }, get library() { return library; } };
}
const item = (s: { library: Awaited<ReturnType<typeof openLibrary>> }, name: string) => s.library.state().items.find((i) => i.id === id[name]) as unknown as Record<string, unknown> & { notes?: { text: string; anchor?: object }[]; path?: string };

test("Chuyển thư viện · Xem tên trước, ngắt giữa chừng, thử lại hai lần vẫn đúng một bản mỗi mục", async (t) => {
  const s = await setup(t);
  // A private file of the owner already has the planned name.
  mkdirSync(path.join(s.root, "Từ thư viện cũ/Hình ảnh"), { recursive: true });
  writeFileSync(path.join(s.root, "Từ thư viện cũ/Hình ảnh/Hình.png"), "của riêng tôi");
  await s.library.scan();
  const before = await readTables(s.db, owner);
  const plan = await s.move.plan();
  const to = Object.fromEntries(plan.rows.map((r: { id: string; to?: string }) => [r.id, r.to]));
  assert.deepEqual(new Set([to[id.pdf], to[id.twin]]), new Set(["Từ thư viện cũ/Tài liệu/Giáo trình tập 1 2.pdf", "Từ thư viện cũ/Tài liệu/Giáo trình tập 1 2 (2).pdf"]));
  assert.equal(to[id.image], "Từ thư viện cũ/Hình ảnh/Hình (2).png");
  assert.equal(to[id.video], "Từ thư viện cũ/Video/_CON.mp4");
  assert.deepEqual(s.files(), ["Từ thư viện cũ/Hình ảnh/Hình.png"], "xem trước chưa chép gì");

  // The line breaks in the middle of the film.
  s.hooks.file = (key, reply) => (key !== id.video ? reply : new Response(new ReadableStream({ start(c) { c.enqueue(bytes(1000, 4)); setTimeout(() => c.error(Error("đứt")), 20); } })));
  await s.move.start();
  assert.equal((await s.states()).video, "failed");
  assert.ok(!s.files().some((f) => f.endsWith(".mp4")));
  // One byte arrives wrong.
  s.hooks.file = async (_key, reply) => { const b = new Uint8Array(await reply.arrayBuffer()); b[500] ^= 1; return new Response(b); };
  await s.move.start();
  assert.equal((await s.states()).video, "wrong");
  assert.ok(!s.files().some((f) => f.endsWith(".mp4")) && !readdirSync(path.join(s.root, ".study-hub/tmp")).length);
  s.hooks.file = undefined;
  await s.again();
  await s.move.start();
  await s.move.start();
  await s.again();
  await s.move.start();
  await s.move.check();
  assert.deepEqual(await s.states(), { pdf: "ok", twin: "ok", image: "ok", video: "ok", link: "ok", note: "ok", board: "ok", trash: "ok", book: "ok", lost: "missing" });
  assert.equal(s.files().length, 6);
  assert.equal(readFileSync(path.join(s.root, "Từ thư viện cũ/Hình ảnh/Hình.png"), "utf8"), "của riêng tôi");
  assert.equal(s.library.state().items.length, 10, "9 mục đã chuyển và 1 tệp riêng");

  // Everything that belongs to an item came with it.
  const pdf = item(s, "pdf");
  assert.deepEqual([pdf.title, pdf.description, pdf.favorite, pdf.archived, pdf.tags, pdf.position], ["Giáo trình: tập 1/2", "Mô tả", true, true, ["ôn thi"], { page: 3, total: 10 }]);
  assert.deepEqual(pdf.notes!.map((n) => [n.text, n.anchor]), [["trang ba", { page: 3 }]]);
  assert.deepEqual([item(s, "trash").trashed, item(s, "video").position, item(s, "link").url, item(s, "note").notes![0].text], [true, { seconds: 61, total: 100 }, "https://example.org/v", "nội dung"]);
  const canvas = item(s, "board").canvas as { nodes: { data: { url?: string } }[]; edges: object[] };
  assert.deepEqual([canvas.nodes[0].data.url, canvas.edges.length], ["study-local://item/" + id.image, 1]);
  const shelves = Object.fromEntries(s.library.state().collections.map((c) => [c.name, c.items])) as Record<string, string[]>;
  assert.deepEqual(shelves, { "Kệ": [id.video, id.pdf, id.link], "Kệ còn dùng": [id.pdf], "Rỗng": [] });
  const record = JSON.parse(readFileSync(path.join(s.root, ".study-hub/moved", id.pdf + ".json"), "utf8"));
  assert.ok(record.notes.length === 2 && JSON.stringify(record.notes).includes('"bold"'), "bản gốc giữ định dạng và ghi chú đã xóa");
  // Nothing on the server has changed so far.
  assert.deepEqual(await readTables(s.db, owner), before);
});

test("Chuyển thư viện · Dừng ngay sau khi đặt tệp thì lần sau nhận lại tệp đó, không chép thêm bản nữa", async (t) => {
  const s = await setup(t);
  const { put } = s.library;
  s.library.put = async (...args) => {
    await put(...args);
    throw Error("tắt máy");
  };
  await s.move.start([id.video]);
  assert.equal(s.files().filter((f) => f.endsWith(".mp4")).length, 1);
  await s.again();
  await s.move.start([id.video]);
  assert.deepEqual([(await s.states()).video, s.files().filter((f) => f.endsWith(".mp4")).length, s.library.state().items.length], ["ok", 1, 1]);
});

test("Dọn · Phục hồi được từ bản sao, đối chiếu lại hai phía, chỉ dọn phần đã xác nhận, làm tiếp phần lỗi", async (t) => {
  const s = await setup(t);
  // Proven first: the backup brings the whole library back with its relations.
  const copy = path.join(work, "copy-" + randomUUID().slice(0, 6));
  await exportFolder(s.db, owner, copy, s.store, true);
  await s.move.start();
  const ok = async () => (await s.move.plan()).rows.filter((r: { state: string }) => r.state === "ok").map((r: { id: string; digest: string }) => ({ id: r.id, digest: r.digest })) as { id: string; digest: string }[];
  const agreed = await ok();
  const study = async () => { const { StudyDoc, StudyEvent, StudyEdition } = await readTables(s.db, owner); return { StudyDoc, StudyEvent, StudyEdition }; };
  const studyBefore = await study();

  // Not confirmed: nothing is asked of the server.
  await assert.rejects(s.move.clean([]), /xác nhận/);
  assert.equal(await s.db.item.count(), 10);
  // Between the check and the confirmation: the server item changes, a local file changes, an object cannot be deleted.
  await s.db.note.create({ data: { id: randomUUID(), itemId: id.link, content: {}, contentText: "vừa thêm" } });
  writeFileSync(path.join(s.root, item(s, "twin").path!), "tôi sửa tệp này");
  const imageKey = `items/${id.image}.png`, trashKey = `items/${id.trash}.txt`;
  s.store.broken.add(imageKey + ".thumb.webp").add(trashKey);
  await s.move.clean(agreed);
  assert.deepEqual(await s.states(), { twin: "changed", image: "partial", link: "changed", trash: "partial", lost: "missing" });
  const parts = (await s.move.list()).rows.find((r: { id: string }) => r.id === id.image).parts;
  assert.deepEqual(parts, { object: "gone", thumb: "failed", row: "kept" });
  assert.deepEqual([existsSync(s.store.at(imageKey)), existsSync(s.store.at(trashKey)), existsSync(s.store.at(`items/${id.pdf}.pdf`)), existsSync(s.store.at(`items/${id.twin}.pdf`))], [false, true, false, true]);
  // Labels and collections that another item still uses are kept.
  assert.deepEqual((await s.db.tag.findMany()).map((x) => x.name), ["kho"]);
  assert.deepEqual((await s.db.collection.findMany()).map((x) => x.name).sort(), ["Kệ", "Kệ còn dùng"]);
  assert.deepEqual(await study(), studyBefore);

  // The store works again: only what is left is done.
  s.store.broken.clear();
  await s.again();
  const rest = (await s.move.plan()).rows.filter((r: { state: string }) => r.state === "partial");
  await s.move.clean(rest.map((r: { id: string; digest: string }) => ({ id: r.id, digest: r.digest })));
  assert.deepEqual(await s.states(), { twin: "changed", link: "changed", lost: "missing" });
  assert.equal(existsSync(s.store.at(imageKey + ".thumb.webp")), false);
  // The new note is fetched. The local edit wins only because the owner says so.
  await s.move.start();
  assert.deepEqual(await s.states(), { twin: "changed", link: "ok", lost: "missing" });
  assert.deepEqual(item(s, "link").notes!.map((n) => n.text), ["vừa thêm"]);
  await s.move.keep(id.twin);
  await s.move.clean(await ok());
  assert.deepEqual(await s.states(), { lost: "missing" });
  assert.equal(readFileSync(path.join(s.root, item(s, "twin").path!), "utf8"), "tôi sửa tệp này");
  assert.equal(s.library.state().items.length, 9);
  assert.equal((await s.move.list()).cleaned, 9);

  // Accounts and study data are untouched, and the backup still restores everything.
  assert.deepEqual(await study(), studyBefore);
  assert.equal(await s.db.user.count(), 1);
  const target = await database();
  const source = await openBackup(copy);
  const { manifest, rows } = await verifyBackup(source);
  const fresh = disk(path.join(work, "restored-" + randomUUID().slice(0, 6)));
  await restoreAll(target, owner, source, manifest, rows, fresh);
  const plain = (r: object[] = []) => r.map((x) => JSON.stringify(Object.entries(x).sort())).sort();
  const back = await readTables(target, owner);
  for (const name of libraryTables) assert.deepEqual(plain(back[name]), plain(rows[name]), name);
  const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
  assert.equal(sha(readFileSync(fresh.at(`items/${id.video}.mp4`))), sha(bytes(90_000, 4)));
});

test("Dọn · Máy chủ từ chối tệp đã đổi, thùng rác không giấu lỗi xóa tệp, mất mạng thì không mất gì", async (t) => {
  const s = await setup(t);
  await s.move.start();
  const { rows } = await s.move.plan();
  const row = (name: string) => rows.find((r: { id: string }) => r.id === id[name]) as { id: string; digest: string };
  // The object itself is no longer what Windows has copied.
  await s.store.write(`items/${id.video}.mp4`, bytes(90_000, 9));
  await s.move.clean([row("video")]);
  assert.equal((await s.states()).video, "changed");
  assert.ok(existsSync(s.store.at(`items/${id.video}.mp4`)));
  // A local copy that has gone is never a reason to clean.
  rmSync(path.join(s.root, item(s, "pdf").path!));
  await s.library.scan();
  await s.move.clean([row("pdf")]);
  assert.equal((await s.states()).pdf, "lost");
  assert.equal(await s.db.item.count({ where: { id: id.pdf } }), 1);
  await s.library.update(id.pdf, { description: "sửa trên máy" });
  await s.move.start();
  assert.deepEqual([(await s.states()).pdf, item(s, "pdf").description, item(s, "pdf").missing], ["ok", "sửa trên máy", undefined]);

  s.store.broken.add(`items/${id.trash}.txt`);
  const first = await removeItem(s.db, s.store, id.trash, () => true);
  assert.deepEqual([first.state, first.object, await s.db.item.count({ where: { id: id.trash } })], ["partial", "failed", 1]);
  s.store.broken.clear();
  assert.equal((await removeItem(s.db, s.store, id.trash, () => true)).state, "done");
  s.hooks.off = true;
  await assert.rejects(s.move.start(), /Không nối được máy chủ/);
  await assert.rejects(s.move.clean([row("note")]), /Không nối được máy chủ/);
  assert.equal(item(s, "note").notes!.length, 1);
  assert.equal(moveInput.safeParse({ op: "clean", owner, id: "x", digest: "a", sha256: null }).success, false);
  assert.equal(moveInput.safeParse({ op: "clean", owner, id: "x", digest: "a".repeat(64), sha256: null, table: "StudyDoc" }).success, false);
});

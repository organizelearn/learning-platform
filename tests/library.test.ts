import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { openLibrary, parts } from "../desktop/library.mjs";
import { checkName, safeName, variants } from "../desktop/names.mjs";
import { rangeOf, serve } from "../desktop/protocol.mjs";
import { createSlugger, matchHeadingId, resolveLibraryLink, slugifyHeading } from "../desktop/ui/markdown-links";
import type { Item as UiItem } from "../desktop/ui/bridge";

type Library = Awaited<ReturnType<typeof openLibrary>>;
type Item = ReturnType<Library["state"]>["items"][number] & Record<string, unknown>;
function folder(t: TestContext) {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "study-library-")));
  const root = path.join(base, "Thư viện");
  mkdirSync(root);
  const opened: Library[] = [];
  t.after(async () => {
    for (const l of opened) await l.close();
    rmSync(base, { recursive: true, force: true, maxRetries: 5 });
  });
  const put = (name: string, body: string) => {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), body);
  };
  const start = async (options = {}) => {
    const library = await openLibrary(root, { create: true, ...options });
    opened.push(library);
    await library.settle();
    return library;
  };
  return { base, root, put, start };
}
const items = (l: Library) => l.state().items as Item[];
const at = (l: Library, p: string) => {
  const found = items(l).find((i) => i.path === p);
  assert.ok(found, "Thiếu " + p);
  return found;
};

test("Thư viện · Đổi tên thư mục và tệp khi ứng dụng đóng vẫn giữ ghi chú, nhãn và hai bộ sưu tập", async (t) => {
  const { root, put, start } = folder(t);
  put("Địa lý/bản đồ.md", "# Bản đồ");
  put("Địa lý/cũ.txt", "nội dung cũ");
  let library = await start();
  const { id } = at(library, "Địa lý/bản đồ.md");
  await library.update(id, { tags: ["ôn thi", "ôn thi"], notes: [{ text: "Xem tỉ lệ 1:50 000" }], position: { scroll: 120 } });
  const sets = [await library.addCollection("Học kỳ 1"), await library.addCollection("Cần ôn")];
  for (const set of sets) await library.collect(set, id, true);
  await library.close();

  renameSync(path.join(root, "Địa lý"), path.join(root, "Môn Địa"));
  renameSync(path.join(root, "Môn Địa/cũ.txt"), path.join(root, "mới.txt"));
  library = await start();
  const item = at(library, "Môn Địa/bản đồ.md");
  assert.equal(item.id, id);
  assert.deepEqual(item.tags, ["ôn thi"]);
  assert.equal((item.notes as { text: string }[])[0].text, "Xem tỉ lệ 1:50 000");
  assert.deepEqual(library.state().collections.map((c: { items: string[] }) => c.items), [[id], [id]]);
  at(library, "mới.txt");
  assert.equal(items(library).length, 2);
  await library.close();

  // The whole folder on another disk opens with the same relations.
  const copy = root + " bản sao";
  const { cpSync } = await import("node:fs");
  cpSync(root, copy, { recursive: true });
  const other = await openLibrary(copy);
  assert.equal(at(other, "Môn Địa/bản đồ.md").id, id);
  await other.close();
});

test("Thư viện · Tệp chép có ID mới, bản giống hệt không bị đoán và liên kết lại giữ thông tin cũ", async (t) => {
  const { root, put, start } = folder(t);
  put("a.txt", "giống nhau");
  let library = await start();
  const { id } = at(library, "a.txt");
  await library.update(id, { notes: [{ text: "của a" }] });
  await library.close();
  copyFileSync(path.join(root, "a.txt"), path.join(root, "b.txt"));
  library = await start();
  assert.equal(at(library, "a.txt").id, id);
  assert.notEqual(at(library, "b.txt").id, id);
  await library.close();

  // Both files are gone and two new ones have the same content: nobody can tell which is which.
  for (const name of ["a.txt", "b.txt"]) unlinkSync(path.join(root, name));
  put("x/c.txt", "giống nhau");
  put("x/d.txt", "giống nhau");
  library = await start();
  const lost = items(library).find((i) => i.id === id)!;
  assert.equal(lost.missing, true);
  assert.deepEqual([...(lost.candidates as string[])].sort(), ["x/c.txt", "x/d.txt"]);
  await library.relink(id, "x/d.txt");
  assert.equal(at(library, "x/d.txt").id, id);
  assert.equal((at(library, "x/d.txt").notes as { text: string }[])[0].text, "của a");
  await library.update(at(library, "x/c.txt").id, { tags: ["riêng"] });
  const b = items(library).find((i) => i.missing)!;
  await assert.rejects(library.relink(b.id, "x/c.txt"), /ghi chú hoặc nhãn riêng/);
});

test("Thư viện · Hai tệp đổi chỗ, tệp thế chỗ và trình soạn thảo lưu bằng thay thế", async (t) => {
  const { root, put, start } = folder(t);
  put("một.md", "nội dung một");
  put("hai.md", "nội dung hai, dài hơn");
  let library = await start();
  const one = at(library, "một.md").id, two = at(library, "hai.md").id;
  await library.close();
  const p = (n: string) => path.join(root, n);
  renameSync(p("một.md"), p("tạm"));
  renameSync(p("hai.md"), p("một.md"));
  renameSync(p("tạm"), p("hai.md"));
  library = await start();
  assert.deepEqual([at(library, "một.md").id, at(library, "hai.md").id], [two, one]);
  // Saved the way many editors do: a new file renamed over the old one.
  writeFileSync(p("một.md.tmp"), "nội dung hai đã sửa");
  renameSync(p("một.md.tmp"), p("một.md"));
  await library.scan();
  assert.equal(at(library, "một.md").id, two);
  await library.settle();
  await library.close();
  // One is deleted and the other takes its name: the notes stay with the file, not with the name.
  unlinkSync(p("một.md"));
  renameSync(p("hai.md"), p("một.md"));
  library = await start();
  assert.equal(items(library).filter((i) => !i.missing).length, 1);
  assert.equal(items(library).find((i) => !i.missing)!.id, one);
  assert.equal(items(library).find((i) => i.missing)!.id, two);
});

test("Thư viện · Chỉ mục hỏng nửa chừng tự phục hồi, cả hai hỏng thì dừng và giữ tệp", async (t) => {
  const { root, put, start } = folder(t);
  put("a.md", "a");
  let library = await start();
  const { id } = at(library, "a.md");
  await library.update(id, { notes: [{ text: "một" }] });
  await library.update(id, { favorite: true });
  await library.close();
  const file = path.join(root, ".study-hub/index.json");
  writeFileSync(file, readFileSync(file, "utf8").slice(0, 60));
  library = await start({ create: false });
  assert.equal(library.recovered, true);
  assert.equal(at(library, "a.md").id, id);
  assert.equal((at(library, "a.md").notes as { text: string }[])[0].text, "một");
  JSON.parse(readFileSync(file, "utf8"));
  await library.close();
  for (const name of [file, file + ".bak"]) writeFileSync(name, "{");
  await assert.rejects(openLibrary(root, { create: true }), { code: "DAMAGED" });
  library = await start({ rebuild: true });
  assert.equal(items(library).length, 1);
  const { readdirSync } = await import("node:fs");
  assert.equal(readdirSync(path.join(root, ".study-hub")).filter((n) => n.includes(".hong-")).length, 2);
  await library.close();
  writeFileSync(file, JSON.stringify({ schema: 9, id: "x", items: {}, collections: {}, tags: {} }));
  await assert.rejects(openLibrary(root), /mới hơn/);
});

test("Thư viện · Mất ổ đĩa không làm mất mục, nối lại thì thấy đủ", async (t) => {
  const { base, root, put, start } = folder(t);
  put("a.md", "a");
  let seen = 0;
  const library = await start({ changed: () => ++seen });
  const { id } = at(library, "a.md");
  await library.close();
  const away = path.join(base, "rút ra");
  const again = await openLibrary(root);
  // Windows holds a watched folder, so only the marker inside is taken away here.
  renameSync(path.join(root, ".study-hub/index.json"), away);
  await again.scan();
  assert.equal(again.connected, false);
  await assert.rejects(again.update(id, { favorite: true }), /mất kết nối/);
  await assert.rejects(again.fileOf(id));
  renameSync(away, path.join(root, ".study-hub/index.json"));
  await again.scan();
  assert.equal(again.connected, true);
  assert.equal(at(again, "a.md").missing, undefined);
  await again.close();
  assert.ok(seen > 0);
  await assert.rejects(openLibrary(path.join(base, "không có")), { code: "GONE" });
  mkdirSync(path.join(base, "trống"));
  await assert.rejects(openLibrary(path.join(base, "trống")), { code: "NEW" });
});

test("Thư viện · Chép vào có xử lý trùng tên, di chuyển không ghi đè, chỉ sửa trường đã biết", async (t) => {
  const { base, root, put, start } = folder(t);
  const outside = path.join(base, "ngoài");
  mkdirSync(path.join(outside, "bộ/nhỏ"), { recursive: true });
  writeFileSync(path.join(outside, "a.txt"), "ngoài");
  writeFileSync(path.join(outside, "bộ/nhỏ/b.txt"), "b");
  put("a.txt", "trong");
  const library = await start();
  await library.createFolder("", "Môn");
  const done = await library.addFiles([path.join(outside, "a.txt"), path.join(outside, "bộ"), path.join(outside, "mất.txt")], "");
  assert.deepEqual([done.added, done.renamed, done.failed.map((f: { name: string }) => f.name)], [2, ["a (2).txt"], ["mất.txt"]]);
  assert.equal(readFileSync(path.join(root, "a.txt"), "utf8"), "trong");
  assert.equal(readFileSync(path.join(outside, "a.txt"), "utf8"), "ngoài");
  at(library, "bộ/nhỏ/b.txt");
  const { id } = at(library, "a (2).txt");
  await library.move(id, "Môn");
  assert.equal(at(library, "Môn/a (2).txt").id, id);
  await library.rename(id, "a.txt");
  await assert.rejects(library.move(id, ""), /cùng tên/);
  assert.equal(await library.moveFolder("Môn", "bộ"), "bộ/Môn");
  assert.equal(at(library, "bộ/Môn/a.txt").id, id);
  await assert.rejects(library.moveFolder("bộ", "bộ/nhỏ"), /chính nó/);
  await assert.rejects(library.addFiles([base], "").then((r) => { if (r.failed.length) throw Error(r.failed[0].reason); }), /đang chứa thư viện/);
  await assert.rejects(library.update(id, { path: "../x" }), /không sửa được/i);
  await assert.rejects(library.remove(id), /vẫn còn/);
  await assert.rejects(library.addLink("javascript:alert(1)"), /http/);
  const link = await library.addLink("https://example.org/bai");
  const canvas = await library.addCanvas("Sơ đồ");
  await library.update(canvas, { canvas: { nodes: [{ id: "1", position: { x: 0, y: 0 }, data: { label: "FIFO" } }], edges: [] } });
  await library.remove(link);
  assert.equal(items(library).filter((i) => i.kind === "link").length, 0);
  assert.equal((items(library).find((i) => i.id === canvas)!.canvas as { nodes: unknown[] }).nodes.length, 1);
});

test("Thư viện · Thấy ngay thay đổi từ Explorer khi đang mở", async (t) => {
  const { root, put, start } = folder(t);
  put("a.md", "a");
  let ring = () => {};
  const library = await start({ wait: 30, changed: () => ring() });
  const { id } = at(library, "a.md");
  const next = new Promise<void>((done, fail) => {
    const timer = setTimeout(() => fail(Error("Không nhận được thay đổi")), 8000);
    ring = () => {
      if (!items(library).some((i) => i.path === "đổi tên.md")) return;
      clearTimeout(timer);
      done();
    };
  });
  renameSync(path.join(root, "a.md"), path.join(root, "đổi tên.md"));
  await next;
  assert.equal(at(library, "đổi tên.md").id, id);
});

test("study-local · Đọc theo Range, từ chối mọi đường ra ngoài thư viện", async (t) => {
  const { base, root, put, start } = folder(t);
  writeFileSync(path.join(base, "bí mật.txt"), "bí mật");
  put("phim.mp4", "0123456789");
  put("trống.txt", "");
  try {
    symlinkSync(base, path.join(root, "lối ra"), "junction");
  } catch {
    // Links need a permission on some machines. The index below covers the same rule.
  }
  const library = await start();
  const dist = path.join(base, "dist");
  mkdirSync(dist);
  writeFileSync(path.join(dist, "index.html"), "<p>app</p>");
  const get = (url: string, headers = {}, method = "GET") =>
    serve(new Request(url, { headers, method }), { library: () => library, dist });
  const { id } = at(library, "phim.mp4");
  const url = "study-local://item/" + id;
  const whole = await get(url);
  assert.deepEqual([whole.status, whole.headers.get("accept-ranges"), whole.headers.get("content-type"), await whole.text()], [200, "bytes", "video/mp4", "0123456789"]);
  const part = await get(url, { Range: "bytes=2-5" });
  assert.deepEqual([part.status, part.headers.get("content-range"), part.headers.get("content-length"), await part.text()], [206, "bytes 2-5/10", "4", "2345"]);
  assert.equal(await (await get(url, { Range: "bytes=-3" })).text(), "789");
  assert.equal(await (await get(url, { Range: "bytes=8-99" })).text(), "89");
  const over = await get(url, { Range: "bytes=10-" });
  assert.deepEqual([over.status, over.headers.get("content-range")], [416, "bytes */10"]);
  assert.equal((await get(url, {}, "HEAD")).headers.get("content-length"), "10");
  assert.equal((await get(url, {}, "POST")).status, 405);
  assert.equal(await (await get("study-local://item/" + at(library, "trống.txt").id)).text(), "");
  assert.equal(await (await get("study-local://app/")).text(), "<p>app</p>");
  for (const bad of ["item/../x", "item/" + id + "/..", "item/..%2F..%2Fx", "item/", "khac/" + id, "app/..%2F..%2Fb%C3%AD%20m%E1%BA%ADt.txt"])
    assert.ok((await get("study-local://" + bad)).status >= 400, bad);

  assert.ok(!items(library).some((i) => i.path?.startsWith("lối ra")));
  for (const bad of ["../bí mật.txt", "a/../../x", "C:\\Windows", "C:x", "/etc", "\\\\server\\x", "a.txt:ads", ".study-hub/index.json", "x\0y"])
    assert.throws(() => parts(bad), /nằm ngoài/, bad);
  if (existsSync(path.join(root, "lối ra"))) await assert.rejects(library.resolve("lối ra/bí mật.txt"), /nằm ngoài/);
  // An index that somebody else prepared cannot point outside either.
  await library.close();
  const file = path.join(root, ".study-hub/index.json");
  const index = JSON.parse(readFileSync(file, "utf8"));
  index.items[id].path = "../bí mật.txt";
  writeFileSync(file, JSON.stringify(index));
  const again = await openLibrary(root);
  t.after(() => again.close());
  const stolen = await serve(new Request(url), { library: () => again, dist });
  // The film is recognised by its content again, so the ID answers with the film or not at all.
  assert.ok(!(await stolen.text()).includes("bí mật"));
});

test("Tên tệp hợp với Windows, Range sai thì bỏ qua", () => {
  for (const bad of ["", "a/b", "CON", "nul.txt", "a.", "a ", ".ẩn", 'a"b', "x".repeat(201)]) {
    if (bad === "a ") continue; // Trimmed, not refused.
    assert.throws(() => checkName(bad), /Tên không dùng được/, bad);
  }
  assert.equal(checkName(" Bài 1.md "), "Bài 1.md");
  assert.equal(safeName('Bài: "1/2"?.pdf'), "Bài 1 2 .pdf");
  assert.equal(safeName("aux.txt"), "_aux.txt");
  assert.equal(safeName("..."), "Tài liệu");
  const names = variants("a.tar.gz");
  assert.deepEqual([names.next().value, names.next().value], ["a.tar.gz", "a.tar (2).gz"]);
  assert.equal(rangeOf("bytes=0-1,4-5", 10), undefined);
  assert.equal(rangeOf("bytes=-0", 10), null);
  assert.deepEqual(rangeOf("bytes=0-", 10), { start: 0, end: 9 });
});

test("Markdown preview · Tạo slug mục lục tiếng Việt và phân giải liên kết trong thư viện", () => {
  assert.equal(slugifyHeading("Đối chiếu với tiếng Việt"), "đối-chiếu-với-tiếng-việt");
  const slug = createSlugger();
  assert.deepEqual([slug("Mở đầu"), slug("Mở đầu"), slug("1. Hệ thống 12 thì (Tenses)")], ["mở-đầu", "mở-đầu-1", "1-hệ-thống-12-thì-tenses"]);

  const toc = [
    { id: "hệ-thống-ngữ-pháp-cốt-lõi", text: "Hệ thống ngữ pháp cốt lõi", level: 2 },
    { id: "đối-chiếu-với-tiếng-việt", text: "Đối chiếu với tiếng Việt", level: 2 },
  ];
  assert.equal(matchHeadingId(toc, "#%C4%91%E1%BB%91i-chi%E1%BA%BFu-v%E1%BB%9Bi-ti%E1%BA%BFng-vi%E1%BB%87t"), "đối-chiếu-với-tiếng-việt");
  assert.equal(matchHeadingId(toc, "HỆ-THỐNG-NGỮ-PHÁP-CỐT-LÕI"), "hệ-thống-ngữ-pháp-cốt-lõi");

  const mk = (id: string, p: string): UiItem => ({
    id, kind: "file", path: p, name: p.split("/").at(-1), folder: p.split("/").slice(0, -1).join("/"), view: "markdown", createdAt: "", updatedAt: "",
  });
  const list = [
    mk("1", "catalog.md"),
    mk("2", "english/reference/grammar.md"),
    mk("3", "vietnamese/culture.md"),
    mk("4", "vietnamese/foundations/README.md"),
  ];
  assert.deepEqual(resolveLibraryLink("", "english/reference/grammar.md#đối-chiếu-với-tiếng-việt", list), {
    kind: "item", item: list[1], hash: "đối-chiếu-với-tiếng-việt",
  });
  assert.deepEqual(resolveLibraryLink("vietnamese/culture", "../culture.md", list), { kind: "item", item: list[2] });
  assert.deepEqual(resolveLibraryLink("", "vietnamese/foundations/", list), { kind: "item", item: list[3] });
  assert.deepEqual(resolveLibraryLink("english/reference", "#mục-1", list), { kind: "anchor", hash: "mục-1" });
  assert.deepEqual(resolveLibraryLink("", "https://nhandan.vn/bai", list), { kind: "external", url: "https://nhandan.vn/bai" });
  assert.deepEqual(resolveLibraryLink("", "javascript:alert(1)", list), { kind: "unsafe" });
  assert.deepEqual(resolveLibraryLink("", "../../ngoai.md", list), { kind: "missing", target: "../../ngoai.md" });
});

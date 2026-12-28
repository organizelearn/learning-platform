import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { guide, headingsOf, searchGuide } from "../lib/guide";
import { clampPage, pageCount, paged, pageFrom, pageNumbers, place } from "../lib/paging";
import { firstSteps } from "../lib/study/first-steps";
import { folderName, inOrder, parentOf, prefixesOf, targetOf, type Node } from "../lib/study/knowledge";
import type { Dashboard } from "../lib/study/types";

test("Phân trang · Số trang, trang vượt quá và khoảng đang xem", () => {
  assert.deepEqual([0, 1, 20, 21, 40, 41].map((n) => pageCount(n, 20)), [1, 1, 1, 2, 2, 3]);
  assert.deepEqual([-1, 0, 1, 3, 9].map((n) => clampPage(n, 3)), [1, 1, 1, 3, 3]);
  const list = Array.from({ length: 45 }, (_, i) => i);
  assert.deepEqual(paged(list, 3, 20), { page: 3, pages: 3, from: 41, to: 45, total: 45, rows: [40, 41, 42, 43, 44] });
  assert.deepEqual(paged(list, 99, 20).rows, [40, 41, 42, 43, 44]);
  assert.deepEqual(paged([], 4, 20).rows, []);
  assert.equal(place(0, 1, 20).pages, 1);
  assert.deepEqual(["", "0", "-2", "1.5", "abc", "1e3", "3"].map(pageFrom), [1, 1, 1, 1, 1, 1, 3]);
});

test("Phân trang · Dãy số luôn có trang đầu, trang cuối và trang đang xem", () => {
  for (let pages = 1; pages <= 30; pages++)
    for (let page = 1; page <= pages; page++) {
      const row = pageNumbers(page, pages), numbers = row.filter(Boolean);
      assert.equal(numbers[0], 1);
      assert.equal(numbers.at(-1), pages);
      assert.ok(numbers.includes(page));
      assert.deepEqual(numbers, [...new Set(numbers)].toSorted((a, b) => a - b));
      assert.ok(row.length <= 7, page + "/" + pages + ": " + row);
      // A gap always hides something: never "1 … 2".
      row.forEach((n, i) => { if (!n) assert.ok(row[i + 1] - row[i - 1] > 1, page + "/" + pages + ": " + row); });
    }
});

test("Hướng dẫn · Mỗi bài một địa chỉ, liên kết trong bài trỏ tới bài có thật", () => {
  const known = new Set(guide.map((a) => "/huong-dan/" + a.slug));
  assert.equal(known.size, guide.length);
  assert.equal(guide.length, 11);
  assert.ok(!known.has("/huong-dan/co-gi-moi"));
  for (const { slug, title, about, body } of guide) {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(title && about && headingsOf(body).length >= 3, slug);
    for (const [, href] of body.matchAll(/\]\(([^)]+)\)/g)) assert.ok(known.has(href), slug + " → " + href);
    // Anyone can read this.
    assert.doesNotMatch(body, /@[\w-]+\.|localhost|127\.0\.0\.1|https?:|_KEY|_ID\b/, slug);
  }
});

test("Hướng dẫn · Tìm không dấu, bài sát ý nhất đứng đầu", () => {
  const first = (query: string) => searchGuide(query)[0]?.slug;
  assert.equal(searchGuide("  ").length, guide.length);
  assert.equal(first("quen ma mo"), "cau-hoi-thuong-gap");
  assert.equal(first("sao lưu"), "cai-dat-ngoai-tuyen");
  assert.equal(first("PHIM TAT"), "phim-tat");
  assert.equal(first("anki"), "tu-ghi-chu-bo-bai");
  assert.match(searchGuide("quen ma mo")[0].line, /mã mở/);
  assert.deepEqual(searchGuide("zzzz"), []);
});

test("Hướng dẫn · Tên in đậm là tên có trên màn hình", () => {
  const read = (dir: string): string => readdirSync(dir, { withFileTypes: true }).map((f) => {
    const path = dir + "/" + f.name;
    return f.isDirectory() ? (f.name === "node_modules" ? "" : read(path)) : /\.(tsx?|mjs|html)$/.test(f.name) ? readFileSync(path, "utf8") : "";
  }).join("\n");
  const flat = (text: string) => text.replaceAll("&amp;", "&").replace(/\s+/g, " ");
  const screens = flat(["app/hoc", "components", "desktop", "lib/study"].map(read).join("\n"));
  // Emphasis on a rule or on something outside the app, not the name of a control.
  const prose = new Set(["mã mở", "Quên mã thì phải xóa gói", "Đừng xóa thư mục .study-hub", ".study-hub", "Đừng bấm phím này khi vừa sao chép mật khẩu",
    "File → Import", "Thêm vào màn hình chính", "Xem thay đổi", "Cmd", "Ctrl", "Enter", "−", "+", "?"]);
  const missing: string[] = [];
  for (const { slug, body } of guide) {
    if (slug === "phim-tat") continue;
    for (const [, bold] of body.matchAll(/\*\*([^*]+)\*\*/g))
      for (const name of prose.has(bold) || /^Ctrl /.test(bold) ? [] : bold.split(" → "))
        if (!screens.includes(name)) missing.push(slug + ": " + name);
  }
  assert.deepEqual(missing, []);
});

test("Các bước bắt đầu · Tự đánh dấu, ẩn khi xong hoặc khi không còn mới", () => {
  const empty = { items: [], events: [], words: [], plan: null, settings: {}, today: "2026-12-27" } as unknown as Dashboard;
  const done = (data: Partial<Dashboard>) => firstSteps({ ...empty, ...data }).filter((s) => s.done).map((s) => s.id);
  assert.deepEqual(firstSteps(empty).map((s) => s.id), ["path", "lesson", "word", "goal"]);
  assert.deepEqual(done({}), []);
  assert.deepEqual(done({ settings: { enabledPacks: ["x"], dailyGoal: 10 } as unknown as Dashboard["settings"] }), ["path", "goal"]);
  assert.deepEqual(done({ words: [{}] as Dashboard["words"] }), ["word"]);
  const at = (at: string) => [{ id: "e", topicId: "t", kind: "typing", at }] as unknown as Dashboard["events"];
  assert.equal(firstSteps({ ...empty, events: at("2026-12-20T03:00:00.000Z") }).length, 4);
  assert.deepEqual(firstSteps({ ...empty, events: at("2026-12-01T03:00:00.000Z") }), []);
});

test("Tài liệu gốc · Thư mục, thứ tự và liên kết giữa các tệp", () => {
  assert.deepEqual(prefixesOf("english/toeic"), ["", "english/", "english/toeic/"]);
  assert.deepEqual(prefixesOf(""), [""]);
  assert.equal(parentOf("english/toeic/a.md"), "english/toeic");
  assert.equal(parentOf("README.md"), "");
  assert.equal(folderName("english"), "Tiếng Anh");
  const node = (name: string, folder = false): Node => ({ prefix: "", name, folder, n: 1, title: name });
  assert.deepEqual(inOrder([node("b.md"), node("10", true), node("README.md"), node("2", true), node("english", true)]).map((n) => n.name).slice(-1), ["b.md"]);
  const from = "english/toeic/a.md";
  assert.match(targetOf(from, "../ielts/b.md")!, /^\/hoc\/tai-lieu\?file=english%2Fielts%2Fb\.md$/);
  assert.equal(targetOf(from, "javascript:alert(1)"), undefined);
});

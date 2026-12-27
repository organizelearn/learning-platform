import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { _electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";

const launch = (folder: string) =>
  _electron.launch({
    args: process.env.STUDY_PACKAGED ? [] : ["desktop"],
    executablePath: path.resolve(process.env.STUDY_PACKAGED || "desktop/node_modules/electron/dist/electron.exe"),
    env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: folder },
  });
async function openShelf(app: ElectronApplication, pick?: string) {
  const errors: string[] = [];
  const first = await app.firstWindow();
  const popup = app.waitForEvent("window");
  await first.getByRole("button", { name: "Kho tài liệu máy", exact: true }).click();
  const win = await popup;
  // Wide enough for every side panel, whatever the screen: on a small one Windows shrinks the window.
  await win.setViewportSize({ width: 1280, height: 800 });
  win.on("pageerror", (e) => errors.push(e.message));
  win.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  if (pick) {
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [folder] })) as never;
    }, pick);
    await win.getByRole("button", { name: "Chọn thư mục" }).click();
  }
  return { win, errors };
}
const row = (win: Page, name: string) => win.getByRole("main").getByRole("listitem").filter({ hasText: name }).getByRole("button");
const back = (win: Page) => win.getByRole("button", { name: "Về danh sách" }).click();

// Two pages with one line each, written by hand so no sample file is needed.
function pdf() {
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>",
    ...[5, 6].map((n) => `<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents ${n} 0 R/Resources<</Font<</F1 7 0 R>>>>>>`),
    ...["Trang mot", "Trang hai"].map((t) => { const s = `BT /F1 24 Tf 40 100 Td (${t}) Tj ET`; return `<</Length ${s.length}>>stream\n${s}\nendstream`; }),
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const start = out.length; out += `${i + 1} 0 obj${o}endobj\n`; return start; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + at.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  return out + `trailer<</Size ${objects.length + 1}/Root 1 0 R>>startxref\n${xref}\n%%EOF`;
}
function wav(seconds: number) {
  const size = 8000 * seconds, b = Buffer.alloc(44 + size, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + size, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(size, 40);
  return b;
}
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("Thư viện · Mở không cần máy chủ: xem tệp, ghi chú, nhãn, mở lại vẫn đủ", async ({}, info) => {
  const root = info.outputPath("Thư viện học");
  mkdirSync(path.join(root, "Kho vận"), { recursive: true });
  writeFileSync(path.join(root, "sách.pdf"), pdf());
  writeFileSync(path.join(root, "Kho vận/fifo.md"), "---\ntitle: FIFO\n---\n# Nhập trước xuất trước\n\n## Định nghĩa 定义\n\nFIFO là 先进先出.\n\n<script>window.hacked = 1</script><img src=\"http://127.0.0.1:9/x.png\">\n\n![xa](http://127.0.0.1:9/y.png)\n" + "\nĐoạn dài.\n".repeat(120));
  writeFileSync(path.join(root, "hình.png"), png);
  writeFileSync(path.join(root, "bài nghe.wav"), wav(60));
  writeFileSync(path.join(root, "bảng.xlsx"), "x");
  const app = await launch(info.outputPath("data"));
  try {
    const { win, errors } = await openShelf(app, root);
    await expect(row(win, "sách.pdf")).toBeVisible();
    expect(await win.evaluate(() => "helper" in window || "require" in window)).toBe(false);
    await win.screenshot({ path: "test-results/library-list.png" });

    await row(win, "sách.pdf").click();
    await expect(win.getByText("Trang mot")).toBeVisible();
    await win.getByRole("button", { name: /Trang sau/ }).click();
    await expect(win.getByText("Trang hai")).toBeVisible();
    await win.getByLabel("Nội dung ghi chú").fill("Ý chính của trang hai");
    await win.getByLabel("Gắn với trang 2").check();
    await win.getByRole("button", { name: "Thêm ghi chú" }).click();
    await win.getByLabel("Tên nhãn").fill("ôn thi");
    await win.getByRole("button", { name: "Gắn nhãn" }).click();
    await expect(win.getByRole("button", { name: "Bỏ nhãn ôn thi" })).toBeVisible();
    await win.screenshot({ path: "test-results/library-pdf.png" });
    await back(win);

    await win.getByRole("button", { name: "Kho vận" }).first().click();
    await row(win, "fifo.md").click();
    await expect(win.getByRole("heading", { name: "Nhập trước xuất trước" })).toBeVisible();
    await expect(win.getByText("先进先出")).toBeVisible();
    expect(await win.evaluate(() => "hacked" in window)).toBe(false);
    await expect(win.locator("article img")).toHaveCount(0);
    await win.screenshot({ path: "test-results/library-markdown.png" });
    await back(win);

    await win.getByRole("button", { name: "Tất cả" }).click();
    await row(win, "hình.png").click();
    await expect.poll(() => win.getByRole("img", { name: "hình.png" }).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
    await back(win);
    await row(win, "bài nghe.wav").click();
    const audio = win.locator("audio");
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.duration)).toBeGreaterThan(59);
    // Seeking only works when the file answers in ranges.
    await audio.evaluate((a: HTMLAudioElement) => new Promise((done) => { a.onseeked = done; a.currentTime = 40; }));
    expect(await audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeCloseTo(40, 0);
    await back(win);
    await row(win, "bảng.xlsx").click();
    await expect(win.getByRole("button", { name: "Mở tệp", exact: true })).toBeVisible();
    await back(win);

    // The page cannot name a path, and has no network.
    const reach = await win.evaluate(async () => {
      const { call } = (window as unknown as { library: { call: (n: string, ...a: unknown[]) => Promise<{ ok: boolean }> } }).library;
      return {
        close: (await call("close")).ok, resolve: (await call("resolve", "..")).ok, add: (await call("addFiles", ["C:\\Windows\\win.ini"], "")).ok,
        folder: (await call("createFolder", "..", "x")).ok, proto: (await call("constructor")).ok,
        net: await fetch("http://127.0.0.1:9/").then(() => true, () => false),
      };
    });
    expect(reach).toEqual({ close: false, resolve: false, add: false, folder: false, proto: false, net: false });
    expect(errors.filter((e) => !e.includes("127.0.0.1:9"))).toEqual([]);
  } finally {
    await app.close();
  }

  // Renamed while the app was closed, then opened again without choosing the folder.
  renameSync(path.join(root, "sách.pdf"), path.join(root, "Kho vận/giáo trình.pdf"));
  const again = await launch(info.outputPath("data"));
  try {
    const { win } = await openShelf(again);
    await row(win, "giáo trình.pdf").click();
    await expect(win.getByText("Ý chính của trang hai")).toBeVisible();
    await expect(win.getByText("Trang hai", { exact: true })).toBeVisible();
    await win.getByRole("button", { name: "Trang trước" }).click();
    await expect(win.getByText("Trang mot")).toBeVisible();
    await win.getByRole("button", { name: "Trang 2", exact: true }).click();
    await expect(win.getByText("Trang hai", { exact: true })).toBeVisible();
    await back(win);
    await win.getByRole("button", { name: "ôn thi" }).first().click();
    await expect(row(win, "giáo trình.pdf")).toBeVisible();
    const index = readFileSync(path.join(root, ".study-hub/index.json"), "utf8");
    expect(index).not.toContain(root.replaceAll("\\", "\\\\"));
  } finally {
    await again.close();
  }
});

test("Thư viện · Kéo thả từ Explorer, thư mục, canvas và bộ sưu tập", async ({}, info) => {
  const root = info.outputPath("kho");
  const outside = info.outputPath("ngoài.txt");
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(root, "ngoài.txt"), "có sẵn");
  writeFileSync(path.join(root, "hình.png"), png);
  writeFileSync(outside, "từ Explorer");
  const app = await launch(info.outputPath("data"));
  try {
    const { win, errors } = await openShelf(app, root);
    await win.getByRole("button", { name: "Tạo thư mục" }).click();
    await win.getByLabel("Tên thư mục").fill("Môn mới");
    await win.getByRole("dialog").getByRole("button", { name: "Tạo thư mục" }).click();
    await expect(win.getByRole("heading", { name: "Môn mới" })).toBeVisible();
    await win.getByRole("button", { name: "Tất cả" }).click();

    // A real drop: the browser only knows the path when Windows gave the file.
    const cdp = await win.context().newCDPSession(win);
    const box = (await win.getByRole("main").boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height - 60 };
    for (const type of ["dragEnter", "dragOver", "drop"] as const)
      await cdp.send("Input.dispatchDragEvent", { type, ...at, data: { items: [], files: [outside], dragOperationsMask: 1 } });
    await expect(row(win, "ngoài (2).txt")).toBeVisible();
    expect(readFileSync(path.join(root, "ngoài.txt"), "utf8")).toBe("có sẵn");
    expect(readFileSync(outside, "utf8")).toBe("từ Explorer");

    await row(win, "ngoài (2).txt").dragTo(win.getByRole("navigation").getByRole("button", { name: "Môn mới" }));
    await expect.poll(() => { try { return readFileSync(path.join(root, "Môn mới/ngoài (2).txt"), "utf8"); } catch { return ""; } }).toBe("từ Explorer");

    await win.getByRole("button", { name: "Tạo bộ sưu tập" }).click();
    await win.getByLabel("Tên bộ sưu tập").fill("Ôn tập");
    await win.getByRole("dialog").getByRole("button", { name: "Tạo bộ sưu tập" }).click();
    await win.getByRole("button", { name: "Canvas mới" }).click();
    await win.getByLabel("Tên canvas").fill("Sơ đồ kho");
    await win.getByRole("dialog").getByRole("button", { name: "Tạo" }).click();
    // Ticked once Windows has stored it.
    await win.getByLabel("Ôn tập").click();
    await expect(win.getByLabel("Ôn tập")).toBeChecked();
    await win.getByRole("button", { name: "Thêm hình ảnh" }).click();
    await win.getByLabel("Ảnh trong thư viện").selectOption("hình.png");
    await win.getByRole("button", { name: "Xong" }).click();
    await expect.poll(() => win.locator(".react-flow img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
    await expect.poll(() => Object.values(JSON.parse(readFileSync(path.join(root, ".study-hub/index.json"), "utf8")).items as Record<string, { canvas?: { nodes: unknown[] } }>).some((i) => i.canvas?.nodes.length === 1)).toBe(true);
    await win.screenshot({ path: "test-results/library-canvas.png" });
    await back(win);
    await win.getByRole("navigation").getByRole("button", { name: "Ôn tập" }).click();
    await expect(row(win, "Sơ đồ kho")).toBeVisible();
    expect(errors).toEqual([]);

    // The folder disappears: nothing is lost and the page says so.
    renameSync(path.join(root, ".study-hub/index.json"), info.outputPath("index.json"));
    writeFileSync(path.join(root, "chuông.txt"), "x");
    await expect(win.getByRole("alert").filter({ hasText: "mất kết nối" })).toBeVisible();
    renameSync(info.outputPath("index.json"), path.join(root, ".study-hub/index.json"));
    await expect(win.getByRole("alert").filter({ hasText: "mất kết nối" })).toBeHidden({ timeout: 10_000 });
    await expect(row(win, "Sơ đồ kho")).toBeVisible();
  } finally {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test("Xem Markdown · Sửa ngoài thấy ngay, giữ chỗ đọc, chọn đoạn, đổi tên và xóa khi đang xem", async ({}, info) => {
  const root = info.outputPath("kho");
  mkdirSync(root, { recursive: true });
  const file = path.join(root, "bảng.markdown");
  const text = (cell: string) => `# Kho\n\n| Phương pháp | Nghĩa |\n|---|---|\n| FIFO | ${cell} |\n\n- mục một\n\n\`\`\`js\nconst a = 1;\n\`\`\`\n\n` + "Đoạn đệm.\n\n".repeat(80) + "## Cuối bài 结尾\n\nTồn kho đầu kỳ 期初库存 là số dư.\n\nĐoạn khác.\n";
  writeFileSync(file, text("nhập trước"));
  writeFileSync(path.join(root, "trống.md"), "");
  const app = await launch(info.outputPath("data"));
  try {
    const { win } = await openShelf(app, root);
    const asked: string[] = [];
    win.on("request", (r) => asked.push(r.url()));
    await row(win, "trống.md").click();
    await expect(win.getByText("Tệp này đang trống")).toBeVisible();
    await back(win);
    await row(win, "bảng.markdown").click();
    await expect(win.getByRole("cell", { name: "nhập trước" })).toBeVisible();
    await expect(win.locator("article pre code")).toHaveText(/const a = 1/);

    const area = win.getByLabel("Nội dung tệp");
    const line = win.getByText("Tồn kho đầu kỳ 期初库存 là số dư.");
    await line.scrollIntoViewIfNeeded();
    const top = await area.evaluate((a) => a.scrollTop);
    expect(top).toBeGreaterThan(300);
    // Saved the way editors on Windows do.
    writeFileSync(file + ".tmp", text("xuất trước, đã sửa"));
    renameSync(file + ".tmp", file);
    await expect(win.getByRole("cell", { name: "xuất trước, đã sửa" })).toBeAttached();
    expect(await area.evaluate((a) => a.scrollTop)).toBe(top);

    await line.selectText();
    await expect(win.getByRole("status").filter({ hasText: "Đã chọn" })).toHaveText(`Đã chọn ${[..."Tồn kho đầu kỳ 期初库存 là số dư."].length} ký tự`);
    await expect(win.getByRole("button", { name: "Tạo bộ bài" })).toBeEnabled();
    expect(asked.filter((u) => !u.startsWith("study-local://"))).toEqual([]);

    renameSync(file, path.join(root, "tên mới.markdown"));
    await expect(win.getByRole("heading", { name: "tên mới.markdown" })).toBeVisible();
    await expect(line).toBeAttached();
    rmSync(path.join(root, "tên mới.markdown"));
    await expect(win.getByText("Tệp đã bị xóa, đổi chỗ")).toBeVisible();
    await expect(line).toBeAttached();
  } finally {
    await app.close();
  }
});

test("Xem Markdown · Mục lục, liên kết nội bộ/ngoài và thanh bên responsive", async ({}, info) => {
  const root = info.outputPath("kb");
  mkdirSync(path.join(root, "english/reference"), { recursive: true });
  writeFileSync(
    path.join(root, "catalog.md"),
    "# Mục lục chung\n\n[Nhảy xuống phần hai](#phần-hai)\n\n[Ngữ pháp Anh – Việt](english/reference/grammar.md#đối-chiếu-với-tiếng-việt)\n\n[Nguồn ngoài](https://example.org/doc)\n\n[Không an toàn](javascript:alert(1))\n\n" +
      "Đoạn dẫn.\n\n".repeat(60) +
      "## Phần hai\n\nNội dung phần hai.\n",
  );
  writeFileSync(
    path.join(root, "english/reference/grammar.md"),
    "# Ngữ pháp tiếng Anh\n\n" + "Chi tiết ngữ pháp.\n\n".repeat(70) + "## Đối chiếu với tiếng Việt\n\nĐiểm giống và khác.\n",
  );

  const app = await launch(info.outputPath("data"));
  try {
    const { win, errors } = await openShelf(app, root);
    const opened: string[] = [];
    await app.evaluate(({ shell }) => {
      (globalThis as unknown as { __opened: string[] }).__opened = [];
      shell.openExternal = async (u: string) => {
        (globalThis as unknown as { __opened: string[] }).__opened.push(u);
      };
    });

    await row(win, "catalog.md").click();
    const toc = win.getByRole("complementary", { name: "Mục lục" });
    await expect(toc).toBeVisible();
    await expect(toc.getByRole("link", { name: "Phần hai" })).toBeVisible();

    // Jump via TOC and verify scroll moves to target section.
    const area = win.getByLabel("Nội dung tệp");
    await toc.getByRole("link", { name: "Phần hai" }).click();
    await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);

    // Unsafe javascript: link is not clickable as an anchor.
    await expect(win.locator("article a", { hasText: "Không an toàn" })).toHaveCount(0);

    // External link opens via shell.openExternal.
    await win.locator("article a", { hasText: "Nguồn ngoài" }).click();
    await expect.poll(() => app.evaluate(() => (globalThis as unknown as { __opened: string[] }).__opened)).toEqual(["https://example.org/doc"]);

    // Internal relative link with #hash opens target file and scrolls to target heading.
    await win.locator("article a", { hasText: "Ngữ pháp Anh – Việt" }).click();
    await expect(win.getByRole("heading", { name: "grammar.md" })).toBeVisible();
    await expect(win.getByText("Điểm giống và khác.")).toBeVisible();
    await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);

    // Back to previous file button restores catalog.md.
    await win.getByRole("button", { name: "Quay lại tệp trước" }).click();
    await expect(win.getByRole("heading", { name: "catalog.md" })).toBeVisible();

    // Content-first Markdown reading: Info starts collapsed; folder tree expands on demand.
    await expect(win.getByRole("complementary", { name: "Thông tin mục" })).toBeHidden();
    await win.getByRole("button", { name: "Mở rộng english" }).click();
    await expect(win.getByRole("navigation", { name: "Kho tài liệu máy" }).getByRole("button", { name: "reference", exact: true })).toBeVisible();

    // Resizable left sidebar & TOC: keyboard/drag widens both and stays responsive.
    const nav = win.getByRole("navigation", { name: "Kho tài liệu máy" });
    const resizer = win.getByRole("separator", { name: "Kéo để chỉnh độ rộng thanh thư viện" });
    const beforeW = (await nav.boundingBox())!.width;
    await resizer.focus();
    await win.keyboard.press("ArrowRight");
    await win.keyboard.press("ArrowRight");
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeGreaterThan(beforeW + 20);

    const tocResizer = win.getByRole("separator", { name: "Kéo để chỉnh độ rộng mục lục" });
    const beforeTocW = (await toc.boundingBox())!.width;
    await tocResizer.focus();
    await win.keyboard.press("ArrowLeft");
    await win.keyboard.press("ArrowLeft");
    await expect.poll(async () => (await toc.boundingBox())!.width).toBeGreaterThan(beforeTocW + 20);

    // Capture a dark-mode reading screenshot to verify scrollbars and panel aesthetics.
    await win.emulateMedia({ colorScheme: "dark" });
    await win.screenshot({ path: "test-results/library-markdown-dark.png" });
    await win.emulateMedia({ colorScheme: "light" });

    // Responsive sidebars: toggling on wide screen and auto-drawer on narrow viewport.
    await win.getByRole("button", { name: "Hiện thông tin" }).click();
    await expect(win.getByRole("complementary", { name: "Thông tin mục" })).toBeVisible();
    await win.getByRole("button", { name: "Ẩn thông tin" }).click();
    await expect(win.getByRole("complementary", { name: "Thông tin mục" })).toBeHidden();
    await win.getByRole("button", { name: "Ẩn thanh thư viện" }).click();
    await expect(win.getByRole("navigation", { name: "Kho tài liệu máy" })).toBeHidden();

    await win.setViewportSize({ width: 760, height: 760 });
    await win.getByRole("button", { name: "Mở thanh thư viện" }).click();
    await expect(win.getByRole("navigation", { name: "Kho tài liệu máy" })).toBeVisible();
    await win.getByRole("button", { name: "Đóng thanh thư viện" }).click();
    await expect(win.getByRole("navigation", { name: "Kho tài liệu máy" })).toBeHidden();

    await win.getByRole("button", { name: "Hiện thông tin" }).click();
    await expect(win.getByRole("complementary", { name: "Thông tin mục" })).toBeVisible();
    await win.getByRole("button", { name: "Đóng thông tin" }).click();
    await expect(win.getByRole("complementary", { name: "Thông tin mục" })).toBeHidden();

    expect(errors).toEqual([]);
    void opened;
  } finally {
    await app.close();
  }
});

// Answers like the study server, as far as decks go. `up` is false while it cannot be reached.
function hubServer() {
  const decks = new Map<string, { key: string; version: number; at: string; title: string; archived: boolean; value: unknown }>();
  const posts: { id: string; key: string; origin?: string; raw: string }[] = [];
  const asked: string[] = [];
  const state = { up: false, ai: false, slow: false, loseNext: false };
  const server = createServer((request, reply) => {
    if (!state.up) return void request.socket.destroy();
    const query = new URL(request.url!, "http://x").searchParams;
    const send = (status: number, body: unknown) => {
      reply.writeHead(status, { "content-type": "application/json" });
      reply.end(JSON.stringify(body));
    };
    let raw = "";
    request.on("data", (d) => (raw += d));
    request.on("end", () => {
      if (query.has("decks")) return send(200, { owner: "chu", demo: false, ai: state.ai, decks: [...decks.values()].map((d) => ({ ...d, value: undefined })) });
      if (query.has("deck")) return send(200, decks.get(query.get("deck")!));
      if (query.has("suggest")) {
        asked.push(raw);
        if (state.slow) return;
        return send(200, { cards: [{ id: "card-" + randomUUID(), term: "SKU", meaning: "mã hàng" }], questions: [] });
      }
      if (!query.has("my")) return send(401, {});
      const { id, key, baseVersion, value } = JSON.parse(raw);
      const repeated = posts.some((p) => p.id === id);
      posts.push({ id, key, origin: request.headers.origin, raw });
      const now = decks.get(key);
      if (!repeated) {
        if ((now?.version ?? 0) !== baseVersion) return send(409, { error: "Máy khác vừa sửa." });
        decks.set(key, { key, version: baseVersion + 1, at: new Date().toISOString(), title: value.title, archived: !!value.archived, value });
      }
      if (state.loseNext) {
        state.loseNext = false;
        // Cut in the middle. A connection that just closes is tried again by Chromium itself.
        reply.writeHead(200, { "content-type": "application/json", "content-length": "500" });
        reply.write('{"version"');
        return void setTimeout(() => request.socket.destroy(), 100);
      }
      send(200, { version: decks.get(key)!.version });
    });
  });
  return { server, state, decks, posts, asked };
}

test("Bộ bài · Soạn bằng mẫu khi không có máy chủ, duyệt, mở lại rồi gửi đúng một bộ; AI và Markdown", async ({}, info) => {
  const root = info.outputPath("kho"), data = info.outputPath("data"), out = info.outputPath("xuất");
  for (const d of [root, data, out]) mkdirSync(d, { recursive: true });
  const file = path.join(root, "bí mật tên tệp.md");
  writeFileSync(file, "# Kho hàng\n\nFIFO — nhập trước, xuất trước\n\nLIFO — nhập sau, xuất trước\n\nLưu ở C:\\\\Users\\\\rieng\\\\ghi.md\n");
  const hub = hubServer();
  await new Promise<void>((done) => hub.server.listen(0, "127.0.0.1", done));
  const address = "http://127.0.0.1:" + (hub.server.address() as AddressInfo).port;
  // Chosen before the first start, so nothing is ever asked of another server on this machine.
  writeFileSync(path.join(data, "helper.json"), JSON.stringify({ address }));
  const stored = () => readdirSync(path.join(root, ".study-hub/drafts")).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(path.join(root, ".study-hub/drafts", n), "utf8")));
  let app = await launch(data);
  try {
    const { win, errors } = await openShelf(app, root);
    await row(win, "bí mật tên tệp.md").click();
    await expect(win.getByText("FIFO — nhập trước, xuất trước")).toBeVisible();
    await win.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article")!));
    await win.getByRole("button", { name: "Tạo bộ bài" }).click();
    await expect(win.getByLabel("Mặt trước thẻ 1")).toHaveValue("FIFO");
    await expect(win.getByLabel("Mặt sau thẻ 1")).toHaveValue("nhập trước, xuất trước");
    await expect(win.getByLabel("Mặt trước thẻ 2")).toHaveValue("LIFO");
    await expect(win.getByRole("button", { name: "Gợi ý bằng AI" })).toBeDisabled();
    await win.getByRole("button", { name: "Trắc nghiệm từ thẻ" }).click();
    await win.getByRole("button", { name: "Điền khuyết từ thẻ" }).click();
    await expect(win.getByRole("heading", { name: "Câu hỏi (4)" })).toBeVisible();
    await win.getByRole("button", { name: "Bỏ câu 4" }).click();
    await win.getByRole("button", { name: "Câu trắc nghiệm" }).click();
    await expect(win.getByRole("button", { name: "Duyệt bộ bài" })).toBeDisabled();
    await win.getByRole("button", { name: "Bỏ câu 4" }).click();
    await win.getByLabel("Tên bộ bài").fill("Xuất kho");
    await win.screenshot({ path: "test-results/deck-editor.png" });
    await win.getByRole("button", { name: "Xem trước" }).click();
    await win.getByText("“FIFO” nghĩa là gì?").click();
    await expect(win.getByText("Đáp án: nhập trước, xuất trước")).toBeVisible();
    await win.getByRole("button", { name: "Sửa tiếp" }).click();
    await win.getByRole("button", { name: "Duyệt bộ bài" }).click();
    await expect(win.getByRole("status").filter({ hasText: "tự gửi lại" })).toBeVisible();
    expect(stored()).toMatchObject([{ state: "waiting", approved: { title: "Xuất kho" } }]);
    // Moved and renamed outside: the deck keeps its ID.
    mkdirSync(path.join(root, "Môn"));
    renameSync(file, path.join(root, "Môn/tên mới.md"));
    await expect(win.getByText(/Nguồn: Môn\/tên mới\.md/)).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await app.close();
  }
  const [{ key }] = stored();

  // Opened again with a server. The answer to the first send gets lost on the way.
  Object.assign(hub.state, { up: true, loseNext: true });
  app = await launch(data);
  try {
    const { win } = await openShelf(app);
    await win.getByRole("navigation").getByRole("button", { name: /^Bộ bài/ }).click();
    await expect.poll(() => hub.posts.length).toBe(1);
    await expect(win.getByText("Chờ gửi", { exact: true })).toBeVisible();
    await win.getByRole("button", { name: "Đồng bộ", exact: true }).click();
    await expect(win.getByText("Đã đồng bộ", { exact: true })).toBeVisible();
    expect(hub.posts.map((p) => p.id)).toEqual([hub.posts[0].id, hub.posts[0].id]);
    expect([...hub.decks.keys()]).toEqual([key]);
    expect(hub.posts[0].origin).toBe(address);
    expect(hub.posts[0].raw).not.toMatch(/bí mật|tên mới|sourceDocId|snippet/);

    // Another machine saved version 2 while this one was edited.
    const first = hub.decks.get(key)!;
    hub.decks.set(key, { ...first, version: 2, title: "Tên máy kia", value: { ...(first.value as object), title: "Tên máy kia" } });
    await win.getByRole("main").getByRole("button", { name: /Xuất kho/ }).click();
    await win.getByLabel("Mặt sau thẻ 2").fill("nhập sau thì xuất trước");
    await win.getByRole("button", { name: "Duyệt bộ bài" }).click();
    await expect(win.getByRole("alert").filter({ hasText: "bản mới hơn" })).toBeVisible();
    await win.screenshot({ path: "test-results/deck-conflict.png" });
    await win.getByRole("button", { name: "Ghép hai bản rồi xem lại" }).click();
    await expect(win.getByLabel("Tên bộ bài")).toHaveValue("Tên máy kia");
    await expect(win.getByLabel("Mặt sau thẻ 2")).toHaveValue("nhập sau thì xuất trước");
    expect(hub.decks.get(key)!.version).toBe(2);
    await win.getByRole("button", { name: "Duyệt bộ bài" }).click();
    await expect.poll(() => hub.decks.get(key)!.version).toBe(3);

    // The suggestion: off until the server offers it, cancelled without a trace, then added by hand.
    hub.state.ai = true;
    await win.getByRole("button", { name: "Về danh sách bộ bài" }).click();
    await win.getByRole("button", { name: "Đồng bộ", exact: true }).click();
    await win.getByRole("main").getByRole("button", { name: /Tên máy kia/ }).click();
    await win.getByRole("button", { name: "Gợi ý bằng AI" }).click();
    const box = win.getByLabel("Nội dung sẽ gửi");
    await expect(box).toHaveValue(/\[đường dẫn\]/);
    await expect(box).not.toHaveValue(/Users/);
    expect(hub.asked).toEqual([]);
    const shown = await box.inputValue();
    hub.state.slow = true;
    await win.getByRole("button", { name: "Gửi đoạn này" }).click();
    await win.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(win.getByRole("button", { name: "Gửi đoạn này" })).toBeEnabled();
    hub.state.slow = false;
    await win.getByRole("button", { name: "Gửi đoạn này" }).click();
    await win.getByRole("button", { name: "Thêm 1 mục vào bản nháp" }).click();
    await expect(win.getByLabel("Mặt trước thẻ 3")).toHaveValue("SKU");
    expect(hub.asked.map((a) => JSON.parse(a))).toEqual([{ text: shown }, { text: shown }]);

    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [folder] })) as never;
    }, out);
    await win.getByRole("button", { name: "Xuất sang Markdown chuẩn v1" }).click();
    await expect.poll(() => (existsSync(path.join(out, "ten-may-kia")) ? readdirSync(path.join(out, "ten-may-kia")).length : 0)).toBe(7);
    // Extra data for practice is optional. A listening question needs the words to read aloud.
    await win.getByText("Dữ liệu luyện thêm, không bắt buộc").nth(2).click();
    await win.getByLabel("Từ đồng nghĩa thẻ 3").fill("mã hàng, item code");
    await win.getByRole("button", { name: "Câu trắc nghiệm" }).click();
    await win.getByLabel("Dạng câu 4").selectOption("listening");
    await win.getByLabel("Lời đọc câu 4").fill("Mã SKU ở trên nhãn.");
    // Closed right after the last key.
    await win.getByLabel("Mặt sau thẻ 3").fill("mã của một mặt hàng");
    await app.close();
    expect(stored()[0].value.cards[2]).toMatchObject({ meaning: "mã của một mặt hàng", synonyms: ["mã hàng", "item code"] });
    expect(stored()[0].value.questions[3]).toMatchObject({ skill: "listening", listen: "Mã SKU ở trên nhãn." });
  } finally {
    await app.close().catch(() => undefined);
    hub.server.closeAllConnections();
    hub.server.close();
  }
});

test("Kho tài liệu máy · Chuyển sang Học tập và Tiện ích, giữ bài đang mở, vẫn không có mạng", async ({}, info) => {
  const root = info.outputPath("kho"), data = info.outputPath("data");
  mkdirSync(root, { recursive: true });
  mkdirSync(data, { recursive: true });
  writeFileSync(path.join(root, "bài.md"), "# Bài\n");
  let loads = 0;
  const server = createServer((req, res) => {
    if (req.url === "/hoc") loads++;
    res.setHeader("content-type", req.url === "/api/study" ? "application/json" : "text/html");
    res.end(req.url === "/api/study" ? '{"demo":true}' : "<h1>Lessons</h1>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  writeFileSync(path.join(data, "helper.json"), JSON.stringify({ address }));
  const app = await launch(data);
  // By address: the launcher is the only page opened from a file, packaged or not.
  const shown = (part: string) =>
    app.evaluate(({ BrowserWindow }, text) => BrowserWindow.getAllWindows().some((w: { isVisible(): boolean; webContents: { getURL(): string } }) => w.isVisible() && w.webContents.getURL().includes(text)), part);
  try {
    const { win } = await openShelf(app, root);
    await expect(row(win, "bài.md")).toBeVisible();
    await expect(win).toHaveTitle("Kho tài liệu máy · Study Hub");
    await expect.poll(() => shown("file:")).toBe(false);
    const go = (name: string) => win.getByRole("group", { name: "Chuyển cửa sổ" }).getByRole("button", { name }).click();
    await win.screenshot({ path: "test-results/library-switch.png" });

    const popup = app.waitForEvent("window");
    await go("Học tập");
    const study = await popup;
    await expect(study.getByText("Lessons")).toBeVisible();
    expect(await study.evaluate(() => "helper" in window || "library" in window || "require" in window)).toBe(false);
    expect(await study.evaluate(() => fetch("study-local://item/x").then(() => true, () => false))).toBe(false);

    // Leaving and coming back keeps the lesson that is open.
    await study.evaluate(() => void (location.hash = "bai=x"));
    await go("Học tập");
    await expect.poll(() => shown("/hoc#bai=x")).toBe(true);
    expect(loads).toBe(1);

    await go("Tiện ích Windows");
    await expect.poll(() => shown("file:")).toBe(true);

    // The same from the keyboard. Keys sent by Playwright never reach a native menu.
    const press = (part: string, keyCode: string) =>
      app.evaluate(({ BrowserWindow }, [text, key]) => {
        const target = BrowserWindow.getAllWindows().find((w: { webContents: { getURL(): string } }) => w.webContents.getURL().includes(text))!;
        target.focus();
        for (const type of ["rawKeyDown", "keyUp"]) target.webContents.sendInputEvent({ type, keyCode: key, modifiers: ["control"] });
      }, [part, keyCode]);
    await press("study-local", "1");
    await expect.poll(() => shown("file:")).toBe(false);
    await press("study-local", "3");
    await expect.poll(() => shown("file:")).toBe(true);
    expect(loads).toBe(1);

    // The buttons gave the library nothing but two windows.
    expect(await win.evaluate((url) => fetch(url).then(() => true, () => false), address + "/api/study")).toBe(false);
    expect(await app.evaluate(({ session }, url) => session.fromPartition("study-library").fetch(url).then(() => true, () => false), address + "/api/study")).toBe(false);
    expect(await win.evaluate(() => "helper" in window || "require" in window)).toBe(false);

    // Without a server it says so and stays where it is.
    await study.close();
    server.closeAllConnections();
    server.close();
    await go("Học tập");
    await expect(win.getByText(/Không kết nối được/)).toBeVisible();
    await expect(row(win, "bài.md")).toBeVisible();
  } finally {
    server.closeAllConnections();
    server.close();
    await app.close();
  }
});

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import { _electron, expect, test, type Page } from "@playwright/test";

const launch = (folder: string) =>
  _electron.launch({
    args: process.env.STUDY_PACKAGED ? [] : ["desktop"],
    executablePath: path.resolve(process.env.STUDY_PACKAGED || "desktop/node_modules/electron/dist/electron.exe"),
    env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: folder },
  });

// Closed while the server answers, so what this machine runs on port 3147 must not decide the test.
const openSettings = (page: Page) =>
  page.locator("#win-settings").evaluate((el) => void ((el as HTMLDetailsElement).open = true));

test("Desktop · Cửa sổ học dùng đúng máy chủ, tách khỏi cầu nối Windows", async ({}, info) => {
  let reply = [401, "{}"] as [number, string];
  const server = createServer((req, res) => {
    if (req.url === "/api/study") {
      res.writeHead(reply[0], { "content-type": "application/json" });
      return res.end(reply[1]);
    }
    res.setHeader("content-type", "text/html");
    res.end(req.url === "/hoc" ? "<h1>Lessons</h1>" : "<h1>Library</h1>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const port = (server.address() as { port: number }).port;
  const app = await launch(info.outputPath("data"));
  try {
    const page = await app.firstWindow();
    const address = page.getByLabel("Địa chỉ Study Hub");
    await expect(address).toHaveValue("http://127.0.0.1:3147");
    const status = page.getByRole("status");
    await openSettings(page);
    await address.fill("http://127.0.0.1:" + port);
    await address.blur();
    await expect(status).toContainText("Bạn cần đăng nhập");
    const usage = (used: number, level: string) =>
      JSON.stringify({ demo: false, usage: { db: { level, reading: { used, limit: 100 } }, files: { level: "ok" } } });
    for (const [next, text] of [
      [[200, usage(96, "locked")], "đã dùng 96% hạn mức, đang khóa ghi"],
      [[503, "{}"], "chưa đọc được kho học"],
      [[200, "<p>Trang khác</p>"], "không trả lời như Study Hub"],
      [[200, usage(10, "ok")], "Đã kết nối và đăng nhập"],
    ] as [[number, string], string][]) {
      reply = next;
      await page.getByRole("button", { name: "Kiểm tra lại" }).click();
      await expect(status).toContainText(text);
    }
    await page.screenshot({ path: "test-results/desktop-status.png", fullPage: true });
    // Only a server that cannot be used brings the address back into view.
    await page.locator("#win-settings summary").click();
    await page.getByRole("button", { name: "Kiểm tra lại" }).click();
    await expect(status).toContainText("Đã kết nối và đăng nhập");
    await expect(address).toBeHidden();
    const popup = app.waitForEvent("window");
    await page.getByRole("button", { name: "Vào học", exact: true }).click();
    const win = await popup;
    await expect(win.getByText("Lessons")).toBeVisible();
    expect(await win.evaluate(() => "helper" in window || "library" in window || "require" in window)).toBe(false);
    // Nor can it read a file of the library.
    expect(await win.evaluate(() => fetch("study-local://item/x").then(() => true, () => false))).toBe(false);
    await win.close();
    // The server goes away: say so and stay usable.
    server.closeAllConnections();
    server.close();
    await page.getByRole("button", { name: "Vào học", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Không kết nối được");
    await page.getByRole("button", { name: "Kiểm tra lại" }).click();
    await expect(status).toContainText("Không kết nối được máy chủ");
    await expect(address).toBeVisible();
  } finally {
    server.close();
    await app.close();
  }
});

test("TC-24 · Tiện ích thật: tắt sẵn, không đọc clipboard, đóng cửa sổ là thoát hẳn", async ({}, info) => {
  const folder = info.outputPath("data");
  const app = await launch(folder);
  // Stand-ins, so the owner's clipboard, browser and startup list are never touched.
  await app.evaluate(({ clipboard, shell, app }) => {
    const seen = { reads: 0, urls: [] as string[], logins: 0 };
    (globalThis as unknown as { seen: typeof seen }).seen = seen;
    clipboard.readText = (() => (++seen.reads, "make up for\nx")) as never;
    shell.openExternal = async (url: string) => void seen.urls.push(url);
    app.setLoginItemSettings = () => void ++seen.logins;
  });
  const seen = () =>
    app.evaluate(() => (globalThis as unknown as { seen: { reads: number; urls: string[]; logins: number } }).seen);
  const page = await app.firstWindow();
  await expect(page.getByLabel("Địa chỉ Study Hub")).toHaveValue("http://127.0.0.1:3147");
  await openSettings(page);
  await expect(page.getByRole("checkbox")).toHaveCount(4);
  for (const box of await page.getByRole("checkbox").all()) await expect(box).not.toBeChecked();
  expect(await seen()).toEqual({ reads: 0, urls: [], logins: 0 });
  // The page has no way into Node, only the listed calls.
  expect(await page.evaluate(() => typeof (window as unknown as { require: unknown }).require)).toBe("undefined");
  expect(await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered("Control+Alt+L"))).toBe(false);

  await page.getByRole("button", { name: "Lấy cụm đã sao chép" }).click();
  await expect(page.getByLabel("Từ hoặc cụm cần tra")).toHaveValue("make up for");
  expect((await seen()).urls).toEqual([]);
  await page.getByRole("button", { name: "Mở trong Study Hub" }).click();
  await expect.poll(async () => (await seen()).urls).toEqual(["http://127.0.0.1:3147/hoc#tra=make%20up%20for"]);
  await page.getByLabel("Giờ nhắc").fill("21:30");
  await page.getByLabel("Giờ nhắc").blur();
  await page.screenshot({ path: "test-results/helper.png", fullPage: true });
  await expect.poll(() => existsSync(path.join(folder, "helper.json"))).toBe(true);
  expect(JSON.parse(readFileSync(path.join(folder, "helper.json"), "utf8"))).toMatchObject({ remindAt: "21:30", tray: false });

  const child = app.process();
  const gone = new Promise((done) => child.once("exit", done));
  await page.close({ runBeforeUnload: false }).catch(() => undefined);
  await gone;
  expect(child.exitCode).not.toBeNull();
});

test("TC-24 · Bật khay thì đóng cửa sổ vẫn chạy, chọn Thoát thì dừng", async ({}, info) => {
  const app = await launch(info.outputPath("data"));
  const page = await app.firstWindow();
  await openSettings(page);
  await page.getByLabel("Ở lại khay khi đóng cửa sổ").check();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(false);
  const child = app.process();
  const gone = new Promise((done) => child.once("exit", done));
  await app.evaluate(({ app }) => void setTimeout(() => app.quit(), 50));
  await gone;
});

test("Tra nhanh · Phím tắt mở cửa sổ nổi từ kho có sẵn, không rời được trang, không có cầu nối khác", async ({}, info) => {
  const folder = info.outputPath("data");
  const app = await launch(folder);
  try {
    // No real shortcut, clipboard or dictionary is touched.
    await app.evaluate(({ clipboard, globalShortcut, session }) => {
      const seen = { urls: [] as string[], run: () => {} };
      (globalThis as unknown as { seen: typeof seen }).seen = seen;
      clipboard.readText = (() => "negotiate") as never;
      globalShortcut.register = ((_keys: string, run: () => void) => ((seen.run = run), true)) as never;
      session.defaultSession.webRequest.onBeforeRequest({ urls: ["https://*/*"] }, (details: { url: string }, answer: (r: object) => void) => {
        seen.urls.push(new URL(details.url).host);
        answer({ cancel: true });
      });
    });
    const page = await app.firstWindow();
    await openSettings(page);
    await page.getByLabel("Phím gọi tra nhanh từ ứng dụng khác").check();
    const popup = app.waitForEvent("window");
    await expect.poll(() => app.evaluate(() => String((globalThis as unknown as { seen: { run: () => void } }).seen.run).length)).toBeGreaterThan(8);
    await app.evaluate(() => (globalThis as unknown as { seen: { run: () => void } }).seen.run());
    const quick = await popup;
    await expect(quick.getByText("Nghĩa tiếng Việt")).toBeVisible();
    expect(await quick.locator("label input").first().inputValue()).toBe("đàm phán");
    expect(await quick.evaluate(() => "helper" in window || "library" in window || "require" in window)).toBe(false);
    // It looks like the rest of the app and follows Windows between light and dark.
    expect(await quick.evaluate(() => document.fonts.load('14px "Be Vietnam Pro"').then((f) => f.length > 0 && getComputedStyle(document.body).fontFamily))).toContain("Be Vietnam Pro");
    const paper = () => quick.evaluate(() => getComputedStyle(document.querySelector("#root > div")!).backgroundColor);
    await quick.emulateMedia({ colorScheme: "light" });
    await expect.poll(paper).toBe("rgb(245, 246, 248)");
    await quick.screenshot({ path: info.outputPath("quick-light.png") });
    await quick.emulateMedia({ colorScheme: "dark" });
    await expect.poll(paper).toBe("rgb(15, 18, 22)");
    await quick.screenshot({ path: info.outputPath("quick-dark.png") });
    // The bridge must never end up in the hands of another page.
    const home = quick.url();
    await quick.evaluate(() => { location.href = "https://example.com/"; });
    await quick.waitForTimeout(500);
    expect(quick.url()).toBe(home);
    const urls = await app.evaluate(() => (globalThis as unknown as { seen: { urls: string[] } }).seen.urls);
    expect(urls.filter((host: string) => host !== "api.dictionaryapi.dev")).toEqual([]);
  } finally {
    await app.close();
  }
});

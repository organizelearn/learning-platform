import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import { _electron, expect, test } from "@playwright/test";

const launch = (folder: string) =>
  _electron.launch({
    args: process.env.STUDY_PACKAGED ? [] : ["desktop"],
    executablePath: path.resolve(process.env.STUDY_PACKAGED || "desktop/node_modules/electron/dist/electron.exe"),
    env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: folder },
  });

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
  await page.getByLabel("Ở lại khay khi đóng cửa sổ").check();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(false);
  const child = app.process();
  const gone = new Promise((done) => child.once("exit", done));
  await app.evaluate(({ app }) => void setTimeout(() => app.quit(), 50));
  await gone;
});

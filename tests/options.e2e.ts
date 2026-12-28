import { home, test, expect, nav, openSettings, practise } from "./fixtures";

type Page = import("@playwright/test").Page;
const data = async (page: Page) => (await page.request.get("/api/study")).json();
const settings = async (page: Page, change: object) => {
  const now = await data(page);
  const res = await page.request.post("/api/study?my", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      op: "settings",
      id: crypto.randomUUID(),
      baseVersion: now.settingsVersion,
      value: { ...now.settings, ...change },
    },
  });
  expect(res.status()).toBe(200);
};
async function trust(page: Page) {
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Mã mở mới").fill("ma-mo-may-nay");
  await page.getByLabel("Nhập lại mã mở").fill("ma-mo-may-nay");
  await page.getByRole("button", { name: "Tin cậy máy này" }).click();
  await expect(page.getByText("Máy tin cậy")).toBeVisible();
}

test("TC-18, TC-03 · Bỏ lỡ hai kỳ chỉ một nhắc trên máy tin cậy, để sau không tính là đã sao lưu", async ({ page }) => {
  await home(page);
  let copies = 0;
  page.on("request", (r) => void (r.url().includes("copy=1") && ++copies));
  await settings(page, { backupDays: 7 });
  await home(page);
  // A machine that is not trusted never offers a copy.
  await expect(page.getByText("Chưa có bản sao dữ liệu học.")).toHaveCount(0);
  await trust(page);
  await expect(page.getByText("Chưa có bản sao dữ liệu học.")).toHaveCount(1);
  await page.getByRole("button", { name: "Để sau" }).click();
  await expect(page.getByText("Chưa có bản sao dữ liệu học.")).toHaveCount(0);
  expect(copies).toBe(0);
  expect((await data(page)).lastBackup).toBeUndefined();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải bản sao" }).click();
  const file = await (await download).path();
  await expect(page.getByText(/Lần gần nhất/)).toBeVisible();
  expect((await data(page)).lastBackup).toBeTruthy();
  const { openBackup } = await import("../lib/study/backup-files");
  const { verifyBackup } = await import("../lib/study/backup");
  const { copyFileSync } = await import("node:fs");
  const saved = test.info().outputPath("copy.json");
  copyFileSync(file, saved);
  const { manifest } = await verifyBackup(await openBackup(saved));
  expect(manifest.demo).toBe(true);
  expect(manifest.counts.StudyDoc).toBe(1);
  await page.screenshot({ path: "test-results/device.png", fullPage: true });
});

test("TC-02 · Đổi múi giờ lưu ở tài khoản và đổi ngày học theo", async ({ page }) => {
  await home(page);
  await openSettings(page, "Học tập & Giao diện");
  await page.getByLabel("Múi giờ").selectOption("Pacific/Kiritimati");
  // Wait for the reload after the save: the message has to outlive it, not just flash.
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("?my"));
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  await saved;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  await expect(page.getByText("Đã lưu.")).toBeVisible();
  await page.getByLabel("Nhắc sao lưu").selectOption("7");
  await expect(page.getByText("Đã lưu.")).toHaveCount(0);
  const now = await data(page);
  expect(now.timezone).toBe("Pacific/Kiritimati");
  expect(now.today).toBe(new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10));
});

test("TC-24 · Tiện ích gửi cụm qua dấu #: điền ô tra, không lên máy chủ, không tự lưu", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await page.goto("/hoc#tra=" + encodeURIComponent("make up for"));
  await expect(page.getByLabel("Tra từ")).toHaveValue("make up for");
  await expect(page.getByRole("button", { name: "Thêm “make up for”" })).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(sent.join()).not.toContain("make");
  expect((await data(page)).words).toHaveLength(0);
});

test("TC-19 · Dán nháp, từ chối, không gọi dịch vụ, không công bố, luồng học vẫn chạy", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const { hostname, protocol } = new URL(r.url());
    if (protocol.startsWith("http") && hostname !== "127.0.0.1") outside.push(r.url());
  });
  await home(page);
  await nav(page, "Bài học");
  await expect(page.getByRole("button", { name: "Bản nháp" })).toHaveCount(0);
  const before = await data(page);
  await settings(page, { drafts: true });
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Bản nháp" }).click();
  const draft = (status: string) =>
    `---\nschemaVersion: 1\nid: "topic-goi-y"\nkind: "topic"\nversion: 1\ntitle: "Gợi ý"\nlang: "vi"\nlevel: "beginner"\ntags: ["thu"]\nsource: "self"\nreviewedAt: "2026-12-26"\nstatus: "${status}"\nprerequisites: []\ngoalKeys: []\nminutes: 10\n---\n\n# Gợi ý\n\nNội dung <script>alert(1)</script> thử.\n`;
  const box = page.getByLabel("Markdown có phần đầu YAML");
  await box.fill(draft("published"));
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.getByText("1 chỗ cần sửa")).toBeVisible();
  await box.fill(draft("draft"));
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.getByText("Đúng định dạng, vẫn là bản nháp")).toBeVisible();
  await page.screenshot({ path: "test-results/draft.png", fullPage: true });
  await page.getByRole("button", { name: "Từ chối và xóa" }).click();
  await expect(box).toHaveValue("");
  const after = await data(page);
  expect(after.digest).toBe(before.digest);
  expect(after.items).toHaveLength(before.items.length);
  await nav(page, "Bài học");
  await page.locator(".sh-list .sh-row").first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  expect(outside).toEqual([]);
});

test("TC-24 · Trò chơi không đọc clipboard, không chạy nền, không đổi lịch hay lượt học", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  await page.addInitScript(() => {
    const w = window as unknown as { reads: number };
    w.reads = 0;
    for (const name of ["read", "readText"] as const)
      navigator.clipboard[name] = (async () => {
        ++w.reads;
        return "";
      }) as never;
    document.addEventListener("paste", () => ++w.reads);
  });
  await home(page);
  await page.evaluate(() => navigator.clipboard.writeText("bí mật"));
  await practise(page, "Kỹ năng & Trò chơi");
  const waiting = page.locator("details").filter({ hasText: "Chưa sẵn sàng" });
  if (!(await waiting.evaluate((node: HTMLDetailsElement) => node.open))) await waiting.locator("summary").click();
  await expect(waiting.getByRole("button", { name: "Bật trong Cài đặt Ghép cặp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bắt đầu Ghép cặp" })).toHaveCount(0);
  // Looking a word up starts from what was typed, never from the clipboard.
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Từ của tôi" }).click();
  await page.getByLabel("Tra từ").fill("enqueue");
  await expect(page.getByRole("button", { name: /enqueue · FIFO/ })).toBeVisible();
  await page.getByRole("button", { name: "Thêm “enqueue”" }).click();
  await expect(page.getByLabel("Danh sách")).toHaveValue("enqueue - ");
  const words = [["bank", "ngân hàng"], ["river", "con sông"], ["tree", "cái cây"]];
  expect((await page.request.post("/api/study?my", {
    headers: { Origin: baseURL! },
    data: {
      op: "words", id: crypto.randomUUID(),
      rows: words.map(([term, meaning]) => ({ key: crypto.randomUUID(), value: { lang: "en", term, meaning } })),
    },
  })).status()).toBe(200);
  await settings(page, { games: true });
  await home(page);
  const before = await data(page);
  await practise(page, "Kỹ năng & Trò chơi");
  await page.getByRole("button", { name: "Bắt đầu Ghép cặp" }).click();
  await page.getByRole("button", { name: "bank" }).click();
  await page.getByRole("button", { name: "con sông" }).click();
  await expect(page.getByText("Chọn sai 1 lần.")).toBeVisible();
  for (const [term, meaning] of words) {
    await page.getByRole("button", { name: term }).click();
    await page.getByRole("button", { name: meaning }).click();
  }
  await expect(page.getByText("Xong ván, chọn sai 1 lần.")).toBeVisible();
  await expect(page.getByText("13 điểm chơi · 1 ván")).toBeVisible();
  await page.screenshot({ path: "test-results/game.png", fullPage: true });
  const after = await data(page);
  expect([after.events, after.rules, after.plan, after.runs]).toEqual([before.events, before.rules, before.plan, before.runs]);
  expect(await page.evaluate(() => (window as unknown as { reads: number }).reads)).toBe(0);
  // Nothing is registered to run once the app is closed.
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});

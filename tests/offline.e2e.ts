import type { Page } from "@playwright/test";
import { home, test, expect, openSettings } from "./fixtures";

// Studying without a network is tested on a production build, see tests/account.
const CODE = "ma-mo-may-nay";
async function trust(page: Page) {
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Mã mở mới").fill(CODE);
  await page.getByLabel("Nhập lại mã mở").fill(CODE);
  await page.getByRole("button", { name: "Tin cậy máy này" }).click();
  await expect(page.getByText("Máy tin cậy")).toBeVisible();
}

test("Máy chưa tin cậy không lưu gì, gói tin cậy chỉ chứa dữ liệu đã mã hóa", async ({
  page,
}) => {
  await home(page);
  const stored = () =>
    page.evaluate(async () => ({
      databases: (await indexedDB.databases()).map((d) => d.name),
      caches: await caches.keys(),
      workers: (await navigator.serviceWorker.getRegistrations()).length,
      local: Object.keys(localStorage),
    }));
  await page.getByRole("button", { name: /^Chỉ mở bài:/ }).click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  await expect(page.locator(".kb-reading")).toBeVisible();
  await expect(page.locator(".kb-reading")).not.toContainText("Yêu thích");
  const before = await stored();
  expect(before.caches).toEqual([]);
  expect(before.workers).toBe(0);
  expect(before.local.filter((k) => /study|learn/i.test(k))).toEqual([]);
  await trust(page);
  const raw = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("study-hub");
      open.onsuccess = () => resolve(open.result);
    });
    const all = <T,>(name: string) =>
      new Promise<T[]>((resolve) => {
        const r = db.transaction(name).objectStore(name).getAll();
        r.onsuccess = () => resolve(r.result);
      });
    const rows = await all<{ data: ArrayBuffer }>("box");
    db.close();
    return rows.map((r) => new TextDecoder().decode(r.data)).join("\n");
  });
  expect(raw.length).toBeGreaterThan(1000);
  expect(raw).not.toContain("TOEIC");
  expect(raw).not.toContain("topic-");
  await page.getByRole("button", { name: "Bỏ tin cậy máy này" }).click();
  await page.getByRole("button", { name: "Bấm lần nữa để xóa gói" }).click();
  await expect(page.getByText("Máy chưa tin cậy")).toBeVisible();
  const after = await stored();
  expect(after.databases).not.toContain("study-hub");
  expect(after.caches).toEqual([]);
});

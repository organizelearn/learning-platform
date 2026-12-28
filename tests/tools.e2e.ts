import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, home, nav, phone, practise, test } from "./fixtures";

const addWords = async (page: Page, baseURL: string, rows: object[]) => {
  const res = await page.request.post("/api/study?my", {
    headers: { Origin: baseURL },
    data: { op: "words", id: randomUUID(), rows: rows.map((value) => ({ key: randomUUID(), value })) },
  });
  expect(res.status(), await res.text()).toBe(200);
};
const select = (page: Page, text: string) =>
  page.locator(".sh-reading").evaluate((root, text) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const at = node.textContent!.indexOf(text);
      if (at < 0) continue;
      node.parentElement!.scrollIntoView({ block: "center" });
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + text.length);
      const selection = getSelection()!;
      selection.removeAllRanges();
      // After the scroll event, which puts the buttons away.
      setTimeout(() => selection.addRange(range), 300);
      return;
    }
    throw Error("Không thấy " + text);
  }, text);

test("Tìm nhanh · Ctrl+K mở bài, từ riêng, ghi chú, màn hình và phiên hôm nay bằng bàn phím", async ({ page, baseURL }) => {
  await home(page);
  await addWords(page, baseURL!, [{ lang: "en", term: "harbour", meaning: "bến cảng" }]);
  const note = await page.request.post("/api/study?my", {
    headers: { Origin: baseURL! },
    data: { op: "note", id: randomUUID(), key: randomUUID(), baseVersion: 0, value: { title: "Mẹo nhớ giới từ", body: "in, on, at", tags: [], pinned: false, links: [] } },
  });
  expect(note.status()).toBe(200);
  await page.reload();
  await page.getByText("Kho thử trên máy").waitFor();
  const box = page.getByRole("dialog", { name: "Tìm nhanh" });
  const find = async (text: string) => {
    await page.keyboard.press("Control+k");
    await expect(box.getByRole("combobox")).toBeFocused();
    await page.keyboard.type(text);
  };
  await find("gia dinh");
  await expect(box.getByRole("option", { name: /^Gia đình/ }).first()).toBeVisible();
  await expect(box.getByRole("option", { name: /^Luyện gõ: Gia đình/ }).first()).toBeVisible();
  await box.getByRole("option", { name: /^Gia đình/ }).first().click();
  await expect(page.locator(".sh-reading h1")).toHaveText("Gia đình");
  await find("ben cang");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("searchbox", { name: "Tra từ" })).toHaveValue("harbour");
  await find("meo nho");
  await box.getByRole("option", { name: "Mẹo nhớ giới từ" }).click();
  await expect(page.getByRole("heading", { name: "Mẹo nhớ giới từ" })).toBeVisible();
  await find("lich su");
  await box.getByRole("option", { name: /^Lịch sử/ }).click();
  await expect(page.getByRole("heading", { name: "Lịch sử" })).toBeVisible();
  await find("xyzkhongco");
  await expect(box.getByText(/Không thấy “xyzkhongco”/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await find("bat dau phien");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Hôm nay", exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/#today\/session$/);
});

test("Chọn chữ trong bài · Lưu từ kèm câu, trích vào ghi chú đang viết, tra nhanh không gọi mạng", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => { if (r.url().startsWith("http") && new URL(r.url()).hostname !== "127.0.0.1") outside.push(r.url()); });
  await home(page);
  await nav(page, "Bài học");
  await page.getByLabel("Tìm bài học").fill("Quầy lễ tân");
  await page.getByRole("button", { name: /^Quầy lễ tân/ }).first().click();
  await expect(page.locator(".sh-reading h1")).toHaveText("Quầy lễ tân");
  const tools = page.getByRole("group", { name: "Với phần đã chọn" });
  const panel = page.getByRole("complementary", { name: "Ghi nhanh trong bài" });
  await select(page, "checks their appointments");
  await tools.getByRole("button", { name: "Lưu từ" }).click();
  await expect(tools).toBeHidden();
  await expect(panel.getByLabel("Từ", { exact: true })).toHaveValue("checks their appointments");
  await expect(panel.getByLabel("Câu ví dụ (không bắt buộc)")).toHaveValue(/^She greets visitors, checks their appointments, .*\.$/);
  await expect(panel.getByLabel("Nghĩa", { exact: true })).toBeFocused();
  await panel.getByLabel("Nghĩa", { exact: true }).fill("kiểm tra lịch hẹn");
  await panel.getByRole("button", { name: "Lưu từ này" }).click();
  await expect(panel.getByText("Đã lưu “checks their appointments”")).toBeVisible();
  // Words just saved are known, and nothing was asked on the network for them.
  await select(page, "checks their appointments");
  await tools.getByRole("button", { name: "Tra nhanh" }).click();
  await expect(tools.getByText("kiểm tra lịch hẹn")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tools).toBeHidden();
  await panel.getByRole("button", { name: "Ghi chú bài này" }).click();
  await panel.getByLabel("Nội dung").fill("Đang viết dở");
  await select(page, "a visitor pass");
  await tools.getByRole("button", { name: "Ghi chú" }).click();
  await expect(panel.getByLabel("Nội dung")).toHaveValue("Đang viết dở\n\n> a visitor pass\n\n");
  expect(outside).toEqual([]);
});

test("Từ của tôi · Điền họ từ rồi luyện ở Kỹ năng & Trò chơi, xuất tệp Anki", async ({ page, baseURL }) => {
  await home(page);
  await addWords(page, baseURL!, [
    { lang: "en", term: "decide", meaning: "quyết định" },
    { lang: "en", term: "store", meaning: "lưu trữ", wordFamily: ["storage"] },
  ]);
  await page.reload();
  await page.getByText("Kho thử trên máy").waitFor();
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Từ của tôi" }).click();
  await page.locator("summary").filter({ hasText: "quyết định" }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByText("Dữ liệu luyện thêm").click();
  await page.getByLabel("Họ từ").fill("decision; decisive");
  await page.getByLabel("Câu điền khuyết").fill("They ____ today.");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByText("decision · decisive")).toBeVisible();
  await page.locator(".sh-menu > summary").click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Xuất Anki" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^tu-vung-.*-anki\.tsv$/);
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("#guid column:1");
  expect(text).toContain("\tdecide\tquyết định<br>Họ từ: decision, decisive\t");
  await practise(page, "Kỹ năng & Trò chơi");
  await page.getByRole("button", { name: "Tiếng Anh", exact: true }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Từ cùng họ" });
  await expect(row).toContainText("2 thẻ có dữ liệu");
  await row.getByRole("button", { name: "Bắt đầu Từ cùng họ" }).click();
  await expect(page.getByRole("heading", { name: /^(decide|store)$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^[AB] (decision|decisive|storage)$/ })).toHaveCount(2);
});

test("Báo cáo · Bảng dữ liệu theo dạng bài, không làm trang cuộn ngang trên điện thoại", async ({ device }) => {
  const page = await device(phone);
  await home(page);
  await nav(page, "Tiến độ");
  await page.getByText(/^Dữ liệu cho từng dạng bài/).click();
  const table = page.getByRole("table");
  await expect(table.getByRole("row").filter({ hasText: "Từ cùng họ" })).toContainText("x-family");
  await expect(table.getByRole("link", { name: "Mẫu soạn cho Thực hành" })).toHaveAttribute("href", /templates\/lab\.md$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole("button", { name: "Tìm nhanh" }).click();
  await expect(page.getByRole("dialog", { name: "Tìm nhanh" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

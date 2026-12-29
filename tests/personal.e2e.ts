import { home, test, expect, phone, nav, practise } from "./fixtures";
import { searchLessons } from "../lib/study/search";
import { readFileSync } from "node:fs";

const data = async (page: import("@playwright/test").Page) =>
  (await page.request.get("/api/study")).json();

test("Ảnh từ vựng · Nén ảnh lớn trước khi gửi và xem được trên thiết bị khác", async ({ page, device }) => {
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Từ của tôi" }).click();
  await page.getByRole("button", { name: "Thêm từ" }).click();
  await page.getByLabel("Danh sách").fill("apple - quả táo");
  await page.getByRole("button", { name: "Xem trước" }).click();
  await page.getByRole("button", { name: "Thêm 1 từ" }).click();
  const word = page.locator("details").filter({ hasText: "quả táo" });
  await word.locator("summary").click();
  await word.getByRole("button", { name: "Sửa", exact: true }).click();
  const upload = page.getByLabel("Tải ảnh từ máy");
  const source = Buffer.concat([readFileSync("public/study-192.png"), Buffer.alloc(4_800_000)]);
  const request = page.waitForRequest((r) => r.url().endsWith("/api/study/image") && r.method() === "POST");
  await upload.setInputFiles({ name: "apple.png", mimeType: "image/png", buffer: source });
  await expect(page.getByPlaceholder(/hoặc bấm Tải ảnh/)).toHaveValue(/^\/api\/study\/image\//);
  const length = Number(await (await request).headerValue("content-length"));
  expect(length).toBeGreaterThan(0);
  expect(length).toBeLessThan(4_500_000);
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByPlaceholder(/hoặc bấm Tải ảnh/)).toHaveCount(0);
  const mobile = await device(phone);
  await home(mobile);
  await nav(mobile, "Bài học");
  await mobile.getByRole("button", { name: "Từ của tôi" }).click();
  const image = mobile.locator('img[alt="apple"]');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test("TC-23 · Dán hai nghĩa và một dòng lặp, gắn ghi chú, gõ từ riêng, không gọi ra ngoài", async ({ page, device }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const { hostname, protocol } = new URL(r.url());
    if (protocol.startsWith("http") && hostname !== "127.0.0.1") outside.push(r.url());
  });
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Từ của tôi" }).click();
  await page.getByRole("button", { name: "Thêm từ" }).click();
  await page.getByLabel("Danh sách").fill("bank - ngân hàng\nbank - bờ sông\nbank - ngân hàng\nriver - ");
  await page.getByRole("button", { name: "Xem trước" }).click();
  await expect(page.getByText("Trùng, sẽ bỏ qua")).toBeVisible();
  await expect(page.getByText("Nghĩa khác của từ đã có: ngân hàng")).toBeVisible();
  expect((await data(page)).words).toHaveLength(0);
  await page.getByLabel("Lấy dòng 2").check();
  await page.screenshot({ path: "test-results/words-preview.png", fullPage: true });
  await page.getByRole("button", { name: "Thêm 2 từ" }).click();
  // The meaning is in the preview too, so wait until that is gone: the demo writes one word after the other.
  await expect(page.getByRole("heading", { name: "Xem trước 4 dòng" })).toHaveCount(0);
  await expect(page.getByText("bờ sông")).toBeVisible();
  const { words, items } = await data(page);
  expect(new Set(words.map((w: { item: { id: string } }) => w.item.id)).size).toBe(2);
  expect(items.some((i: { keyword: string }) => i.keyword === "bank")).toBe(false);

  // The note is written next to the word: the search and the open word stay.
  const search = page.getByLabel("Tra từ");
  await search.fill("bank");
  const river = page.locator("details").filter({ hasText: "bờ sông" });
  await river.locator("summary").click();
  await river.getByRole("button", { name: "Ghi chú" }).click();
  const panel = page.getByRole("complementary", { name: "Ghi chú nhanh" });
  await panel.getByLabel("Tiêu đề").fill("Bờ sông");
  await panel.getByLabel("Nội dung").fill("Khác với [[bank]] chỉ tiền.");
  await panel.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(panel.getByText("Đã lưu ghi chú.")).toBeVisible();
  await panel.getByRole("button", { name: "Đóng ghi nhanh" }).click();
  await expect(panel).toHaveCount(0);
  await expect(search).toHaveValue("bank");
  await expect(river).toHaveAttribute("open");
  await page.getByRole("group", { name: "Phần kho" }).getByRole("button", { name: "Ghi chú" }).click();
  await page.getByRole("button", { name: /Bờ sông/ }).click();
  await page.getByRole("button", { name: "Sửa" }).click();
  await expect(page.getByText("khớp 2 mục, chọn một")).toBeVisible();
  await page.getByRole("button", { name: "bank · ngân hàng" }).click();
  await expect(page.getByText("khớp 2 mục")).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page.getByRole("button", { name: /Bờ sông/ })).toBeVisible();
  const book = await (await page.request.get("/api/study?notebook=1")).json();
  const target = words.find((w: { card: { meaning: string } }) => w.card.meaning === "bờ sông");
  expect(book.notes[0].value.links.map((l: { id: string }) => l.id)).toEqual([target.item.id]);

  // Own words are cards at once, next to the ones from lessons.
  await nav(page, "Luyện tập");
  await expect(page.getByText("0 đến hạn · 2 thẻ mới")).toBeVisible();
  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: "Tự chọn thẻ" }).click();
  await page.getByLabel("Chép một lượt trước khi nhớ").uncheck();
  await page.getByRole("button", { name: "Bắt đầu 2 thẻ" }).click();
  await page.getByLabel("Câu trả lời").fill("bank");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Chính xác")).toBeVisible();
  expect(outside).toEqual([]);

  const mobile = await device(phone);
  await home(mobile);
  await nav(mobile, "Bài học");
  await mobile.getByRole("button", { name: "Từ của tôi" }).click();
  await expect(mobile.getByText("bờ sông")).toBeVisible();
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await mobile.screenshot({ path: "test-results/words-mobile.png", fullPage: true });
});

test("TC-22 · Xem chênh lệch rồi hủy giữ nguyên lịch, đổi rồi trở lại được", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Từ của tôi" }).click();
  await page.getByRole("button", { name: "Thêm từ" }).click();
  await page.getByLabel("Danh sách").fill("bank - ngân hàng");
  await page.getByRole("button", { name: "Xem trước" }).click();
  await page.getByRole("button", { name: "Thêm 1 từ" }).click();
  await expect(page.getByText("ngân hàng")).toBeVisible();
  await nav(page, "Luyện tập");
  await page.getByRole("button", { name: "Ôn 1 thẻ mới" }).click();
  await page.getByRole("button", { name: "Lật thẻ" }).click();
  await page.keyboard.press("2");
  await expect(page.getByText("Nhớ · Ôn lại")).toBeVisible();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await page.getByRole("button", { name: "Về danh sách thẻ" }).click();
  await page.getByRole("button", { name: "Chỉnh cách tính lịch" }).click();
  await expect(page.getByRole("heading", { name: "Cài đặt", exact: true })).toBeVisible();
  await page.getByText("Cách tính lịch ôn").click();
  await page.getByRole("button", { name: "Xem chênh lệch" }).click();
  await expect(page.getByText("1 thẻ đổi cách tính")).toBeVisible();
  await page.screenshot({ path: "test-results/rules.png", fullPage: true });
  await page.getByRole("button", { name: "Hủy" }).click();
  expect((await data(page)).rulesVersion).toBe(0);
  await page.getByRole("button", { name: "Xem chênh lệch" }).click();
  await page.getByRole("button", { name: "Đổi 1 thẻ" }).click();
  await expect(page.getByText("Gõ, FSRS: 1 thẻ")).toBeVisible();
  await page.getByRole("button", { name: "Trở lại lần đổi trước" }).click();
  await expect(page.getByText("Tự chấm Nhớ/Quên: 1 thẻ")).toBeVisible();
});

test("NFR-03 · 20 lần tìm ở màn 360 px, p95 dưới 2 giây, không cuộn ngang", async ({ device }) => {
  const page = await device(phone);
  await home(page);
  await nav(page, "Bài học");
  // Every term must have results under the F-06 rule: title, keyword, level and tags, not the body.
  const { items } = await data(page);
  const terms = ["hang doi", "gia dinh", "家", "toeic", "ielts"];
  const counts = terms.map((t) => searchLessons(items, { query: t }).length);
  console.log(terms.map((t, i) => `${t}: ${counts[i]}`).join(", "));
  expect(Math.min(...counts)).toBeGreaterThan(0);
  expect(searchLessons(items, { query: "visitor" })).toHaveLength(0);
  expect(items.length).toBeGreaterThan(100);
  const times: number[] = [];
  for (let i = 0; i < 20; ++i) {
    const term = terms[i % terms.length];
    await page.getByLabel("Tìm bài học").fill("khongcobainay");
    await expect(page.locator(".sh-list .sh-row")).toHaveCount(0);
    const start = Date.now();
    await page.getByLabel("Tìm bài học").fill(term);
    await page.locator(".sh-list .sh-row").first().waitFor();
    times.push(Date.now() - start);
  }
  const p95 = times.sort((a, b) => a - b)[18];
  console.log(`Tìm kiếm p95 ${p95} ms trên bản dev`);
  expect(p95).toBeLessThan(2000);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("TC-06 · Tìm không dấu, đúng một bài, xóa lọc không tạo lượt", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await expect(page.locator(".sh-list .sh-row")).toHaveCount(20);
  const search = page.getByLabel("Tìm bài học");
  await search.fill("hang doi");
  await expect(page.locator(".sh-list .sh-row")).toHaveCount(1);
  await search.fill("khongcobainay");
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.locator(".sh-list .sh-row")).toHaveCount(20);
  expect((await data(page)).events).toHaveLength(0);
  await search.fill("hang doi");
  await page.locator(".sh-list .sh-row").first().click();
  await expect(page.getByText("Phiên bản 1")).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  const events = (await data(page)).events;
  expect(events.map((e: { kind: string; topicId: string }) => [e.kind, e.topicId])).toEqual([["complete", "topic-queue"]]);
});

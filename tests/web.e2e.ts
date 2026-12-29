import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, home, nav, phone, practise, test } from "./fixtures";

const pager = (page: Page) => page.getByRole("navigation", { name: "Phân trang" });
const current = (page: Page) => pager(page).locator('[aria-current="page"]');
const fits = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);

test("Phân trang · Mở bài từ trang 3 rồi Back và F5 vẫn ở trang 3, lọc thì về trang 1", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await pager(page).getByRole("button", { name: "Trang 3", exact: true }).click();
  await expect(page).toHaveURL(/#library\?page=3$/);
  await expect(pager(page)).toContainText("41–60 trong");
  const rows = page.locator("button.sh-row");
  await expect(rows.first()).toBeInViewport();
  const title = await rows.nth(4).locator("strong").innerText();
  await rows.nth(4).click();
  await expect(page.locator(".sh-reading h1")).toHaveText(title);
  await page.goBack();
  await expect(current(page)).toHaveText("3");
  await expect(rows.nth(4).locator("strong")).toHaveText(title);
  await page.reload();
  await expect(current(page)).toHaveText("3");
  await expect(rows.nth(4).locator("strong")).toHaveText(title);
  await page.getByLabel("Thời lượng tối đa").selectOption("30");
  await expect(current(page)).toHaveText("1");
  await expect(page).toHaveURL(/#library\?max=30$/);
  // The filter is in the address too, so its second page is the same one after F5.
  await pager(page).getByRole("button", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/#library\?max=30&page=2$/);
  await page.reload();
  await expect(current(page)).toHaveText("2");
  await expect(page.getByLabel("Thời lượng tối đa")).toHaveValue("30");
  // An address from before, or one that goes too far, still opens something.
  await page.goto("/hoc#library?page=999");
  await page.reload();
  await expect(pager(page).getByRole("button", { name: "Trang sau" })).toHaveCount(0);
  await expect(rows.first()).toBeVisible();
});

test("Phân trang · Từ của tôi chia trang, chủ đề đã chọn còn nguyên khi sang trang", async ({ page, baseURL }) => {
  await home(page);
  const res = await page.request.post("/api/study?my", {
    headers: { Origin: baseURL! },
    data: { op: "words", id: randomUUID(), rows: Array.from({ length: 45 }, (_, i) => ({ key: randomUUID(), value: { lang: "en", term: "word" + String.fromCharCode(97 + (i % 26)) + (i > 25 ? "x" : ""), meaning: "nghĩa " + i } })) },
  });
  expect(res.status(), await res.text()).toBe(200);
  await page.goto("/hoc#library/words?page=3");
  await page.reload();
  await expect(pager(page)).toContainText("41–45 trong 45");
  await page.getByRole("searchbox", { name: "Tra từ" }).fill("worda");
  await expect(pager(page)).toHaveCount(0);
  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: "Chọn nhiều chủ đề" }).click();
  const topics = page.getByRole("group", { name: "Chủ đề" }).getByRole("button");
  await topics.nth(1).click();
  await pager(page).getByRole("button", { name: "Trang 2", exact: true }).click();
  await topics.first().click();
  await expect(page.getByRole("button", { name: "Bỏ chọn 2 chủ đề" })).toBeVisible();
  await pager(page).getByRole("button", { name: "Trang trước" }).click();
  await expect(page.getByRole("group", { name: "Chủ đề" }).locator('[aria-pressed="true"]')).toHaveCount(1);
});

test("Đọc bài · Mục lục theo phần đang đọc, bấm là tới, nút lên đầu trang", async ({ page, device }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await home(page);
  await nav(page, "Bài học");
  await page.getByLabel("Tìm bài học").fill("quay le tan");
  await page.locator("button.sh-row").first().click();
  const toc = page.getByRole("navigation", { name: "Mục lục" });
  const parts = toc.getByRole("button");
  await expect(parts.nth(2)).toBeVisible();
  const name = await parts.last().innerText();
  const address = page.url();
  await parts.last().click();
  await expect(page.locator(".sh-reading").getByRole("heading", { name, exact: true })).toBeInViewport();
  await expect(parts.last()).toHaveAttribute("aria-current", "location");
  // The address belongs to the screen, not to the heading.
  expect(page.url()).toBe(address);
  const up = page.getByRole("button", { name: "Lên đầu trang" });
  await up.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(up).toHaveCount(0);
  const small = await device(phone);
  await small.goto(address);
  await expect(small.locator(".sh-reading h1")).toBeVisible();
  await expect(small.getByRole("navigation", { name: "Mục lục" })).toBeHidden();
  await small.getByRole("button", { name: "Mục lục" }).click();
  await small.getByRole("navigation", { name: "Mục lục" }).getByRole("button", { name, exact: true }).click();
  await expect(small.locator(".sh-reading").getByRole("heading", { name, exact: true })).toBeInViewport();
  await expect(small.getByRole("navigation", { name: "Mục lục" })).toBeHidden();
  await fits(small, "bài học");
});

test("Phím tắt · Dấu ? mở bảng, không mở khi đang gõ hoặc khi có cửa sổ khác", async ({ page }) => {
  await home(page);
  const keys = page.getByRole("dialog", { name: "Phím tắt" });
  await page.keyboard.press("?");
  await expect(keys).toBeVisible();
  await expect(keys).toContainText("Tìm nhanh bài, từ, ghi chú và màn hình");
  await page.keyboard.press("Escape");
  await expect(keys).toBeHidden();
  await nav(page, "Bài học");
  await page.getByLabel("Tìm bài học").pressSequentially("a?");
  await expect(page.getByLabel("Tìm bài học")).toHaveValue("a?");
  await expect(keys).toBeHidden();
  await page.keyboard.press("Control+k");
  const find = page.getByRole("dialog", { name: "Tìm nhanh" });
  await find.getByRole("button").or(find).first().focus();
  await page.keyboard.press("?");
  await expect(keys).toBeHidden();
  await find.getByRole("combobox").fill("phim tat");
  await page.keyboard.press("Enter");
  await expect(keys).toBeVisible();
});

test("Các bước bắt đầu · Tự đánh dấu việc đã làm, Ẩn thì nhớ trên máy", async ({ page, baseURL }) => {
  await home(page);
  const steps = page.getByRole("region", { name: "Các bước bắt đầu" });
  await expect(steps).toContainText("0/4");
  await steps.getByRole("button", { name: /^Đặt mục tiêu/ }).click();
  await page.getByLabel("Mục tiêu mỗi ngày").selectOption("5");
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  await expect(page.getByText("Đã lưu.", { exact: true })).toBeVisible();
  const res = await page.request.post("/api/study?my", {
    headers: { Origin: baseURL! },
    data: { op: "words", id: randomUUID(), rows: [{ key: randomUUID(), value: { lang: "en", term: "harbour", meaning: "bến cảng" } }] },
  });
  expect(res.status()).toBe(200);
  await page.goto("/hoc");
  await page.reload();
  await expect(steps).toContainText("2/4");
  await steps.getByRole("button", { name: "Ẩn" }).click();
  await expect(steps).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Phiên học hôm nay" })).toBeVisible();
  await expect(steps).toHaveCount(0);
});

test("Hướng dẫn · Tìm không dấu, đọc, sang bài sau, có gì mới, địa chỉ lạ trả 404 tiếng Việt", async ({ page }) => {
  await home(page);
  await page.getByRole("navigation", { name: "Trợ giúp" }).getByRole("link", { name: "Hướng dẫn" }).click();
  await expect(page.getByRole("heading", { name: "Hướng dẫn sử dụng" })).toBeVisible();
  const list = page.locator(".doc-list a");
  await expect(list).toHaveCount(11);
  await page.getByLabel("Tìm trong hướng dẫn").fill("quen ma mo");
  await expect(list.first()).toContainText("Câu hỏi thường gặp");
  await page.getByLabel("Tìm trong hướng dẫn").fill("zzzz");
  await page.getByRole("button", { name: "Xem mọi bài" }).click();
  await list.filter({ hasText: "Luyện tập" }).first().click();
  await expect(page).toHaveURL(/\/huong-dan\/luyen-tap$/);
  await expect(page.locator(".doc-text h1")).toHaveText("Luyện tập");
  await page.getByRole("navigation", { name: "Bài khác" }).getByRole("link", { name: /Bài sau/ }).click();
  await expect(page.locator(".doc-text h1")).toHaveText("Lộ trình");
  await page.getByRole("navigation", { name: "Các bài hướng dẫn" }).getByRole("link", { name: "Có gì mới" }).click();
  await expect(page.locator(".doc-text")).toContainText("Mới nhất");
  await expect(page.locator(".doc-text")).not.toContainText("Unreleased");
  for (const path of ["/khong-co-trang-nay", "/huong-dan/khong-co"]) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBe(404);
    await expect(page.getByText("Không có trang nào ở địa chỉ này")).toBeVisible();
  }
  await page.getByRole("link", { name: "Xem hướng dẫn" }).click();
  await expect(page).toHaveURL(/\/huong-dan$/);
});

test("Màn hình mới · Không tràn ngang ở điện thoại, máy tính bảng và máy tính", async ({ page }) => {
  await home(page);
  for (const width of [360, 768, 901, 1181, 1440, 1920]) {
    await page.setViewportSize({ width, height: width === 901 ? 430 : 800 });
    for (const path of ["/hoc", "/hoc#library?page=2", "/huong-dan", "/huong-dan/phim-tat", "/huong-dan/ung-dung-windows", "/khong-co"]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeAttached();
      await fits(page, path + " · " + width);
    }
  }
});

test("Bài học · Bộ lọc còn nguyên sau F5 và Back, từ khóa không vào địa chỉ, nút quay lại không tạo vòng lặp", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "TOEIC", exact: true }).click();
  await page.getByLabel("Trạng thái học").selectOption("new");
  await page.getByLabel("Tìm bài học").fill("quay");
  await expect(page).toHaveURL(/#library\?track=TOEIC&status=new$/);
  const row = page.locator("button.sh-row").first();
  const title = await row.locator("strong").innerText();
  await row.click();
  await expect(page.locator(".sh-reading h1")).toHaveText(title);
  await page.reload();
  await page.locator(".sh-reader .sh-back").click();
  await expect(page.getByLabel("Tìm bài học")).toHaveValue("quay");
  await expect(page.getByLabel("Trạng thái học")).toHaveValue("new");
  await expect(row.locator("strong")).toHaveText(title);
  await page.reload();
  await expect(page.getByLabel("Tìm bài học")).toHaveValue("quay");
  // One more step back leaves the list, it does not open the lesson again.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Hôm nay", exact: true })).toBeVisible();
  await page.goForward();
  await page.getByRole("button", { name: "Bỏ lọc Chưa học" }).click();
  await expect(page).toHaveURL(/#library\?track=TOEIC$/);
  await page.getByLabel("Tìm bài học").fill("khongcobainay");
  await expect(page.getByRole("heading", { name: "Không có bài phù hợp" })).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page).toHaveURL(/#library$/);
  await expect(page.getByLabel("Tìm bài học")).toHaveValue("");
});

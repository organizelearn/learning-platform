import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, home, nav, phone, test } from "./fixtures";

type Item = { id: string; track: string; quiz: boolean; title: string; cardId?: string; revision: string };

test("Phiên hôm nay · Ôn thẻ, bỏ qua sửa lỗi, học bài mới rồi tổng kết trên điện thoại", async ({ device, request, folder }) => {
  const { digest, items } = (await (await request.get("/api/study")).json()) as { digest: string; items: Item[] };
  const learned = items.find((i) => i.track === "TOEIC" && i.quiz && i.cardId)!;
  const fresh = items.find((i) => i.track === "TOEIC" && i.id !== learned.id)!;
  const { lesson } = await (await request.get("/api/study?topic=" + learned.id)).json();
  const question = lesson.question ?? lesson.questions[0];
  // Eight days ago: read, one card remembered and one question missed.
  const at = new Date(Date.now() - 8 * 86400000).toISOString();
  for (const extra of [
    { kind: "complete" },
    { kind: "recall", response: "remember", cardId: learned.cardId },
    { kind: "quiz", response: "x", questionId: question.id, correct: false, answer: "y" },
  ]) {
    const id = randomUUID();
    await writeFile(path.join(folder, id + ".json"), JSON.stringify({
      id, topicId: learned.id, digest, title: learned.title, track: learned.track, version: 1, revision: learned.revision, at, ...extra,
    }));
  }
  const page = await device(phone);
  await home(page);
  await expect(page.getByText("1 thẻ ôn · 1 lỗi cần sửa · 1 bài mới")).toBeVisible();
  await expect(page.getByRole("list", { name: "Các chặng của phiên" }).getByRole("listitem")).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: "test-results/today-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Bắt đầu phiên hôm nay" }).click();

  const steps = page.getByRole("list", { name: "Các bước của phiên" }).getByRole("listitem");
  const now = page.locator('.sh-flow-bar [aria-current="step"]');
  await expect(now).toHaveText("1. Ôn thẻ");
  await page.getByRole("button", { name: "Lật thẻ" }).click();
  await page.getByRole("button", { name: "Nhớ" }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await page.getByRole("button", { name: "Tiếp: Sửa lỗi" }).click();
  await expect(steps.first()).toContainText("đã xong");

  await expect(now).toHaveText("2. Sửa lỗi");
  await expect(page.getByText("Câu 1/1")).toBeVisible();
  await page.getByRole("button", { name: "Bỏ qua bước này" }).click();
  await expect(steps.nth(1)).toContainText("đã bỏ qua");

  await expect(now).toHaveText("3. Bài mới");
  await expect(page.getByRole("heading", { name: fresh.title, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hoàn tất bước này" })).toHaveCount(0);
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Hoàn tất bước này" }).click();

  const result = page.getByRole("region", { name: "Tổng kết phiên" });
  await expect(result).toContainText("Thẻ đã ôn1/1");
  await expect(result).toContainText("Lỗi đã sửa0/1");
  await expect(result).toContainText("Bài đã học1/1");
  await page.screenshot({ path: "test-results/session-result.png", fullPage: true });
  await result.getByRole("button", { name: "Về Hôm nay" }).click();
  await expect(page.getByText("1 lỗi cần sửa · 1 bài mới")).toBeVisible();
  await expect(page.getByText("Đã xong phiên hôm nay")).toBeVisible();

  // Stopping before anything is done leaves nothing to go on with.
  await page.getByRole("button", { name: "Học thêm một phiên" }).click();
  await page.getByRole("button", { name: "Dừng phiên" }).click();
  await expect(page.getByRole("heading", { name: "Phiên học hôm nay" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tiếp tục phiên" })).toHaveCount(0);
});

test("Phiên hôm nay · F5 hoặc rời trang giữa phiên rồi học tiếp đúng bước, không hỏi lại thẻ đã trả lời", async ({ page, request, folder }) => {
  const { digest, items } = (await (await request.get("/api/study")).json()) as { digest: string; items: Item[] };
  const learned = items.filter((i) => i.track === "TOEIC" && i.cardId).slice(0, 2);
  const at = new Date(Date.now() - 8 * 86400000).toISOString();
  for (const item of learned)
    for (const extra of [{ kind: "complete" }, { kind: "recall", response: "remember", cardId: item.cardId }]) {
      const id = randomUUID();
      await writeFile(path.join(folder, id + ".json"), JSON.stringify({
        id, topicId: item.id, digest, title: item.title, track: item.track, version: 1, revision: item.revision, at, ...extra,
      }));
    }
  await home(page);
  await page.getByRole("button", { name: "Bắt đầu phiên hôm nay" }).click();
  await expect(page).toHaveURL(/#today\/session$/);
  // Nothing but the exercise and the way out of it.
  await expect(page.getByRole("button", { name: /^Luyện tập/ })).toBeHidden();
  await expect(page.getByRole("button", { name: "Dừng phiên" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tìm nhanh" })).toBeVisible();
  await expect(page.getByText("Thẻ 1/2")).toBeVisible();
  const first = (await page.locator(".sh-card h2").textContent())!;
  await page.getByRole("button", { name: "Lật thẻ" }).click();
  await page.getByRole("button", { name: "Nhớ" }).click();
  await expect(page.getByRole("button", { name: "Thẻ tiếp theo" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Thẻ 1/1")).toBeVisible();
  await expect(page.locator(".sh-card h2")).not.toHaveText(first);
  // Only ids are kept, in this tab.
  const kept = await page.evaluate(() => sessionStorage.getItem("studyhub:sitting"));
  expect(kept).not.toContain(learned[0].title);
  expect(kept).not.toContain(first);

  await page.goBack();
  await expect(page.getByText("Bước 1/2")).toBeVisible();
  await nav(page, "Tiến độ");
  await nav(page, "Hôm nay");
  await page.getByRole("button", { name: "Tiếp tục phiên" }).click();
  await page.getByRole("button", { name: "Lật thẻ" }).click();
  await page.getByRole("button", { name: "Nhớ" }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await page.getByRole("button", { name: "Tiếp: Bài mới" }).click();
  await page.reload();
  await expect(page.locator('.sh-flow-bar [aria-current="step"]')).toHaveText("2. Bài mới");
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await page.getByRole("button", { name: "Hoàn tất bước này" }).click();
  const result = page.getByRole("region", { name: "Tổng kết phiên" });
  await expect(result).toContainText("Thẻ đã ôn2/2");
  await expect(result).toContainText("Bài đã học1/1");
  // The end of one sitting offers what could come next.
  await result.getByRole("button", { name: /^Học thêm ~/ }).click();
  await expect(page.locator('.sh-flow-bar [aria-current="step"]')).toContainText("1.");
  await page.getByRole("button", { name: "Dừng phiên" }).click();
  await expect(page.getByRole("button", { name: "Tiếp tục phiên" })).toHaveCount(0);
  await page.goto("/hoc#today/session");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hôm nay", exact: true })).toBeVisible();
});

test("Địa chỉ · Back, Forward và F5 giữ đúng màn hình, liên kết hỏng về Hôm nay", async ({ page }) => {
  await home(page);
  const tab = (name: string) => page.getByRole("navigation").getByRole("button", { name: new RegExp("^" + name) });
  await tab("Luyện tập").click();
  await page.getByRole("button", { name: "Kỹ năng & Trò chơi" }).click();
  await expect(page).toHaveURL(/#practice\/skills$/);
  await tab("Bài học").click();
  await page.getByRole("button", { name: "TOEIC", exact: true }).click();
  await expect(page).toHaveURL(/#library\?track=TOEIC$/);
  const row = page.locator(".sh-list .sh-row").first();
  const title = (await row.locator("strong").textContent())!;
  await row.click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "TOEIC", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Kỹ năng & Trò chơi" })).toBeVisible();
  await page.goForward();
  await page.goForward();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await page.evaluate(() => { location.hash = "#lesson/khong-co"; });
  await expect(page.getByRole("button", { name: "Chọn bài khác" })).toBeVisible();
  await page.evaluate(() => { location.hash = "#khong-co"; });
  await expect(page.getByRole("heading", { name: "Phiên học hôm nay" })).toBeVisible();
});

test("Địa chỉ · Back về mục mở bằng liên kết # không tải lại trang", async ({ page }) => {
  await home(page);
  await page.evaluate(() => { location.hash = "#library?track=TOEIC"; });
  await expect(page.getByRole("heading", { name: "Kho bài học" })).toBeVisible();
  await page.evaluate(() => { (window as { stays?: boolean }).stays = true; });
  await page.locator(".sh-list .sh-row").first().click();
  await expect(page.locator(".sh-reading h1")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Kho bài học" })).toBeVisible();
  expect(await page.evaluate(() => (window as { stays?: boolean }).stays)).toBe(true);
});

test("Mở bài từ đâu thì quay lại đúng nơi đó", async ({ page }) => {
  await home(page);
  const back = page.locator(".sh-reader .sh-back");
  const current = page.getByRole("navigation", { name: "Phần học" }).locator("[aria-current]");
  await page.getByRole("button", { name: /^Chỉ mở bài:/ }).click();
  await expect(back).toHaveText("Hôm nay");
  await expect(current).toHaveText("Hôm nay");
  await back.click();
  await expect(page.getByRole("heading", { name: "Phiên học hôm nay" })).toBeVisible();
  await page.evaluate(() => { location.hash = "#report"; });
  await page.getByText(/^Chưa học: \d+ bài$/).click();
  await page.getByRole("list").getByRole("button").first().click();
  await expect(back).toHaveText("Tiến độ");
  const title = await page.locator(".sh-reading h1").innerText();
  await expect(page).toHaveTitle(title + " · Study Hub");
  await back.click();
  await expect(page).toHaveURL(/#report$/);
  await expect(page.getByRole("heading", { name: "Tiến độ", level: 1 })).toBeVisible();
});

test("Màn hình 360 px · Không tab nào cuộn ngang", async ({ device }) => {
  const page = await device(phone);
  await home(page);
  const id = (await (await page.request.get("/api/study")).json()).items[0].id;
  for (const hash of [
    "today", "practice", "practice/typing", "practice/skills", "practice/more", "library", "library?track=TOEIC", "library/decks", "library/words", "library/notes",
    "plan", "report", "report/exams", "report/history", "settings", "settings/device", "lesson/" + encodeURIComponent(id), "lesson/" + encodeURIComponent(id) + "?mode=practice",
  ]) {
    await page.evaluate((to) => { location.hash = to; }, "#" + hash);
    await expect(page.locator("main h1, main h2").first(), hash).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), hash).toBeLessThanOrEqual(360);
  }
});

import { home, test, expect, phone, nav, practise } from "./fixtures";

test("Học theo chủ đề trước khi đọc, tiếp tục trên điện thoại và ôn từng thẻ", async ({ page, device }) => {
  await home(page);
  await practise(page, "Tự chọn & Trò chơi");
  await page.getByLabel("Chương trình").selectOption({ label: "IELTS 4.0-4.5" });
  const words = ["sleep", "exercise", "shopping", "street markets"];
  for (const title of ["Giấc ngủ", "Tập thể dục", "Mua sắm", "Chợ địa phương"])
    await page.getByRole("button", { name: new RegExp("^" + title) }).click();
  await page.screenshot({ path: "test-results/topic-picker.png", fullPage: true });
  await page.getByRole("button", { name: "Bắt đầu 4 từ" }).click();
  await expect(page.getByRole("heading", { name: "sleep" })).toBeVisible();
  await page.getByLabel("Câu trả lời").fill("sleep");
  await page.getByLabel("Câu trả lời").press("Enter");
  await expect(page.getByText("Chính xác")).toBeVisible();
  const review = async () => (await (await page.request.get("/api/study?review=1")).json()).cards;
  expect(await review()).toHaveLength(1);

  const mobile = await device(phone);
  await home(mobile);
  await practise(mobile, "Tự chọn & Trò chơi");
  await mobile.getByRole("button", { name: /Làm tiếp phiên dở/ }).click();
  const field = mobile.getByLabel("Câu trả lời");
  async function type(word: string) {
    await field.fill(word);
    await field.press("Enter");
    await mobile.getByRole("button", { name: "Tiếp", exact: true }).click();
  }
  for (const word of words.slice(1)) {
    await expect(mobile.getByRole("heading", { name: word })).toBeVisible();
    await type(word);
  }
  await expect(mobile.locator(".sh-context")).toHaveText(/giấc ngủ/i);
  await expect(mobile.getByText("sleep", { exact: true })).toHaveCount(0);
  await expect(mobile.getByText("Gợi ý", { exact: true })).toHaveCount(0);
  await field.fill("slep");
  await field.press("Enter");
  await expect(mobile.getByText("Chưa đúng · sleep")).toBeVisible();
  await mobile.getByRole("button", { name: "Tiếp", exact: true }).click();
  for (const word of words.slice(1)) await type(word);
  await expect(mobile.locator(".sh-context")).toHaveText(/giấc ngủ/i);
  await type("sleep");
  await expect(mobile.getByText(/Đã tự gõ đúng 4\/4 từ/)).toBeVisible();
  expect(await review()).toHaveLength(4);
  await mobile.getByRole("button", { name: "Xong" }).click();
  await nav(mobile, "Luyện tập");
  await mobile.getByRole("button", { name: "Ôn 4 thẻ mới" }).click();
  await mobile.getByRole("button", { name: "Lật thẻ" }).click();
  await mobile.getByRole("button", { name: "Nhớ" }).click();
  await expect(mobile.getByText(/Nhớ · Ôn lại/)).toBeVisible();
  const { events } = await (await page.request.get("/api/study")).json();
  expect(events.some((e: { kind: string }) => e.kind === "complete")).toBe(false);
  await nav(mobile, "Hôm nay");
  await practise(mobile, "Tự chọn & Trò chơi");
  await mobile.getByRole("button", { name: "Học theo chủ đề" }).click();
  await mobile.getByRole("searchbox").fill("giac ngu");
  await mobile.getByRole("button", { name: /^Giấc ngủ/ }).click();
  await expect(mobile.getByRole("button", { name: "Bắt đầu 1 từ" })).toBeEnabled();
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await mobile.screenshot({ path: "test-results/topic-mobile.png", fullPage: true });
});

test("TC-20 · Gõ 你好 bằng IME: Enter chọn chữ không nộp, gửi lại một lượt, mở lại phiên dở", async ({
  page,
  device,
}) => {
  const events = async () =>
    (await (await page.request.get("/api/study")).json()).events.filter(
      (e: { kind: string }) => e.kind === "practice",
    );
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("searchbox").fill("你好");
  await page.locator(".sh-list .sh-row").first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  await nav(page, "Luyện tập");
  await page.getByRole("button", { name: "Luyện gõ" }).click();
  await page.getByRole("button", { name: "Bắt đầu 1 thẻ" }).click();
  const field = page.getByLabel("Câu trả lời");
  await expect(page.getByRole("heading", { name: "你好" })).toBeVisible();

  // The input method composes, Enter picks the candidate.
  const ime = await page.context().newCDPSession(page);
  await field.focus();
  await ime.send("Input.imeSetComposition", { text: "nihao", selectionStart: 5, selectionEnd: 5 });
  await field.dispatchEvent("keydown", { key: "Enter", keyCode: 229, isComposing: true, bubbles: true });
  await page.waitForTimeout(300);
  expect(await events()).toHaveLength(0);
  await ime.send("Input.insertText", { text: "你好" });
  await expect(field).toHaveValue("你好");
  // The answer is stored, the response is lost, the same ID goes out again.
  let lost = false;
  await page.route("**/api/study", async (route) => {
    if (route.request().method() !== "POST" || lost) return route.continue();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await field.press("Enter");
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect(page.getByText("Chính xác")).toBeVisible();
  expect(await events()).toHaveLength(1);
  await page.keyboard.press("Enter");

  // Recall: the word is hidden, a wrong answer shows the difference and asks for a correction.
  await expect(page.getByText("Nhớ từ nghĩa")).toBeVisible();
  await expect(page.getByRole("heading", { name: "你好" })).toHaveCount(0);
  await field.fill("你号");
  await field.press("Enter");
  await expect(page.getByText("Chưa đúng")).toBeVisible();
  await expect(page.locator(".sh-diff ins")).toContainText("好");
  await page.screenshot({ path: "test-results/practice.png", fullPage: true });
  await field.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Thoát phiên" }).click();

  // Another device continues at the correction.
  const mobile = await device(phone);
  await home(mobile);
  await practise(mobile, "Tự chọn & Trò chơi");
  await mobile.getByRole("button", { name: /Làm tiếp phiên dở/ }).click();
  await expect(mobile.getByText("Gõ lại cho đúng")).toBeVisible();
  await mobile.getByLabel("Câu trả lời").fill("你好");
  await mobile.getByRole("button", { name: "Nộp" }).click();
  await mobile.getByLabel("Câu trả lời").fill("你好");
  await mobile.getByRole("button", { name: "Nộp" }).click();
  await mobile.getByRole("button", { name: "Tiếp" }).click();
  await expect(mobile.getByRole("heading", { name: "Tổng kết phiên gõ" })).toBeVisible();
  await expect(mobile.getByText("0/1")).toBeVisible();
  await expect(mobile.getByText(/chữ\/phút|Thiếu mẫu/)).toBeVisible();
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await mobile.screenshot({ path: "test-results/practice-mobile.png", fullPage: true });
  expect((await events()).map((e: { practice: { phase: string } }) => e.practice.phase).reverse())
    .toEqual(["copy", "test", "correction", "test"]);
  // Typing never schedules a card.
  await mobile.getByRole("button", { name: "Xong" }).click();
  await nav(mobile, "Luyện tập");
  await expect(mobile.getByText(/1 thẻ mới/).first()).toBeVisible();
});

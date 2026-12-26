import { home, test, expect, phone } from "./fixtures";

test("TC-20 · Gõ 你好 bằng IME: Enter chọn chữ không nộp, gửi lại một lượt, mở lại phiên dở", async ({
  page,
  device,
}) => {
  const events = async () =>
    (await (await page.request.get("/api/study")).json()).events.filter(
      (e: { kind: string }) => e.kind === "practice",
    );
  await home(page);
  await page.getByRole("button", { name: "Kho bài học" }).first().click();
  await page.getByRole("searchbox").fill("你好");
  await page.locator(".sh-list .sh-row").first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  await page.getByRole("button", { name: "Ôn thẻ" }).click();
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
  await mobile.getByRole("button", { name: /^Luyện gõ/ }).click();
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
  await mobile.getByRole("button", { name: "Ôn thẻ" }).click();
  await expect(mobile.getByText(/1 thẻ mới/).first()).toBeVisible();
});

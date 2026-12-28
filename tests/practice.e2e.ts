import type { Page } from "@playwright/test";
import { home, test, expect, phone, nav, practise } from "./fixtures";

test("Học theo chủ đề trước khi đọc, tiếp tục trên điện thoại và ôn từng thẻ", async ({ page, device }) => {
  await home(page);
  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: "Chọn nhiều chủ đề" }).click();
  await page.getByLabel("Chương trình").selectOption({ label: "IELTS 4.0-4.5" });
  const words = ["sleep", "exercise", "shopping", "street markets"];
  await expect(page.getByRole("button",{name:/^Giấc ngủ/})).toHaveCount(0);
  for (const title of ["Sức khỏe", "Mua sắm"])
    await page.getByRole("button", { name: new RegExp("^" + title) }).click();
  await page.screenshot({ path: "test-results/topic-picker.png", fullPage: true });
  await page.getByRole("button", { name: "Bắt đầu 4 từ" }).click();
  await expect(page.getByRole("heading", { name: "sleep" })).toBeVisible();
  const direct=page.getByLabel("Câu trả lời");
  await expect(direct).toBeFocused();
  await page.keyboard.type("sl");
  await page.getByRole("heading",{name:"sleep"}).click();
  await page.keyboard.type("ex");
  await expect(direct).toHaveValue("slex");
  await expect(page.locator('.sh-letters [data-status="wrong"]')).toHaveText("x");
  await page.keyboard.press("Backspace");
  await page.screenshot({path:"test-results/direct-typing.png"});
  await page.keyboard.type("ep");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Chính xác")).toBeVisible();
  const review = async () => (await (await page.request.get("/api/study?review=1")).json()).cards;
  expect(await review()).toHaveLength(1);

  const mobile = await device(phone);
  await home(mobile);
  await practise(mobile, "Luyện gõ");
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
  // The navigation waits outside the exercise.
  await mobile.getByRole("button", { name: "Dừng ôn" }).click();
  await nav(mobile, "Hôm nay");
  await practise(mobile, "Luyện gõ");
  const firstTopic = mobile.locator(".sh-topic-grid button").first();
  await expect(firstTopic).toBeInViewport();
  expect((await firstTopic.boundingBox())!.y).toBeLessThan(450);
  await mobile.screenshot({path:"test-results/topics-compact.png"});
  await mobile.getByRole("button", { name: "Chọn nhiều chủ đề" }).click();
  // The start button follows a long list, above the navigation at the bottom.
  const list = mobile.getByRole("group", { name: "Chủ đề", exact: true }).getByRole("button");
  await list.first().click();
  await mobile.evaluate(() => window.scrollTo(0, 0));
  const go = mobile.getByRole("button", { name: /^Bắt đầu [0-9]+ từ/ });
  await list.nth(4).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(go).toBeInViewport({ ratio: 1 });
  const [bar, menu] = [(await go.boundingBox())!, (await mobile.getByRole("navigation", { name: "Phần học" }).boundingBox())!];
  expect(bar.y + bar.height).toBeLessThanOrEqual(menu.y);
  await list.first().click();
  await mobile.getByRole("searchbox").fill("sleep");
  await mobile.getByRole("button", { name: /^Sức khỏe/ }).click();
  await expect(mobile.getByRole("button", { name: "Bắt đầu 2 từ" })).toBeEnabled();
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
  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: "Tự chọn thẻ" }).click();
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
  await practise(mobile, "Luyện gõ");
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

test("Chi tiết chủ đề · Bật gói, lọc từ, Chép từ rồi Nhớ từ nghĩa chỉ trên các từ đang lọc", async ({ page, device }) => {
  await home(page);
  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: "Bật gói Từ vựng cơ bản" }).click();
  await expect(page.getByRole("region", { name: "Gói từ có sẵn" })).toHaveCount(0);
  // Topics with many words come before the lessons, which have one.
  const topics = page.getByRole("group", { name: "Chủ đề", exact: true }).getByRole("button");
  await expect(topics.first()).toContainText("0/20 đã học");
  await page.screenshot({ path: "test-results/topic-grid.png", fullPage: true });
  const name = (await topics.first().locator("strong").textContent())!;
  await topics.first().click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  const modes = page.getByRole("region", { name: "Chế độ luyện gõ" });
  await expect(modes.getByRole("button", { name: /^Chép từ/ })).toContainText("10 từ");
  await expect(modes.getByRole("button", { name: /^Ôn từ đến hạn/ })).toHaveCount(0);
  await modes.getByText(/^Chưa sẵn sàng/).click();
  await expect(modes.getByRole("button", { name: /^Ôn từ đến hạn/ })).toBeDisabled();
  await expect(modes.getByRole("button", { name: /^Gõ Pinyin/ })).toHaveCount(0);
  await page.screenshot({ path: "test-results/topic-detail.png", fullPage: true });

  const words = page.getByRole("region", { name: "Danh sách từ" });
  await expect(words.getByRole("listitem")).toHaveCount(20);
  const term = (await words.getByRole("listitem").first().locator("strong").textContent())!;
  await page.getByRole("region", { name: "Lọc từ" }).getByRole("searchbox").fill(term);
  const left = await words.getByRole("listitem").count();
  await expect(modes.getByText(`theo bộ lọc (${left}/20 từ)`)).toBeVisible();

  await modes.getByRole("button", { name: /^Chép từ/ }).click();
  const field = page.getByLabel("Câu trả lời");
  async function run(answers: (page: Page) => Promise<string>) {
    for (let i = 0; i < left; i++) {
      await field.fill(await answers(page));
      await field.press("Enter");
      await expect(page.getByText("Chính xác")).toBeVisible();
      await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    }
  }
  const shown = page.locator(".sh-card h2");
  await run(async () => (await shown.textContent())!);
  await expect(page.getByText(`Đã chép ${left}/${left} từ.`)).toBeVisible();
  await page.getByRole("button", { name: "Xong" }).click();
  // Copying says nothing about memory.
  await expect(words.getByRole("listitem").first()).toContainText("Chưa học");

  const lesson = await (await page.request.get("/api/study")).json();
  const id = lesson.events[0].topicId;
  const { cards } = (await (await page.request.get("/api/study?topic=" + id)).json()).lesson;
  await modes.getByRole("button", { name: /^Nhớ từ nghĩa/ }).click();
  await run(async () => {
    const meaning = await page.locator(".sh-context").textContent();
    return cards.find((c: { meaning: string }) => c.meaning === meaning).term;
  });
  await expect(page.getByText(`${left}/${left}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xong" }).click();
  await expect(words.getByRole("listitem").first()).toContainText("Đã học");
  await page.getByRole("button", { name: "Tất cả chủ đề" }).click();
  await expect(topics.first()).toContainText(`${left}/20 đã học`);
  const { events } = await (await page.request.get("/api/study")).json();
  expect(events.some((e: { kind: string }) => e.kind === "complete")).toBe(false);

  const mobile = await device(phone);
  await home(mobile);
  await practise(mobile, "Luyện gõ");
  const width = () => mobile.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBeLessThanOrEqual(360);
  await mobile.getByRole("group", { name: "Chủ đề", exact: true }).getByRole("button").first().click();
  await expect(mobile.getByRole("region", { name: "Danh sách từ" })).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(360);
  await mobile.screenshot({ path: "test-results/topic-detail-mobile.png", fullPage: true });
});

test("Luyện gõ từ bài chưa xác nhận, thoát giữa chừng rồi làm tiếp", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("searchbox").fill("quay le tan");
  await page.getByRole("button", { name: /Quầy lễ tân.*TOEIC 225/ }).first().click();
  await expect(page.getByRole("button", { name: "Xác nhận đã học" })).toBeVisible();
  await page.getByRole("button", { name: /Luyện gõ Văn phòng/ }).click();
  await expect(page).toHaveURL(/\?mode=practice$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Văn phòng", exact:true })).toBeVisible();
  await page.getByRole("region",{name:"Lọc từ"}).locator("input").first().fill("reception desk");
  // Leaving before the first answer keeps nothing. After a wrong one, the session waits.
  await page.getByRole("button", { name: /^Nhớ từ nghĩa/ }).click();
  await page.getByLabel("Câu trả lời").fill("sai");
  await page.getByLabel("Câu trả lời").press("Enter");
  await expect(page.getByText(/Chưa đúng/)).toBeVisible();
  const answer = (await page.locator(".sh-feedback strong span").textContent())!;
  await page.getByRole("button", { name: "Tạm dừng" }).click();
  await page.getByRole("button", { name: "Thoát phiên" }).click();
  await page.getByRole("button", { name: "Về bài học" }).click();
  await expect(page.getByRole("button", { name: "Xác nhận đã học" })).toBeVisible();

  await practise(page, "Luyện gõ");
  await page.getByRole("button", { name: /Làm tiếp phiên dở/ }).click();
  await expect(page.getByText("Gõ lại cho đúng")).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await page.getByLabel("Câu trả lời").fill(answer);
    await page.getByLabel("Câu trả lời").press("Enter");
  }
  await page.getByRole("button", { name: "Tiếp", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng kết phiên gõ" })).toBeVisible();
});

test("Luyện gõ · Back từ phiên về chủ đề rồi về danh sách, F5 giữ chủ đề và cho làm tiếp", async ({ page }) => {
  await home(page);
  await practise(page, "Luyện gõ");
  const search = page.getByRole("searchbox").first();
  await search.fill("a");
  const topic = page.getByRole("group", { name: "Chủ đề" }).getByRole("button").first();
  await topic.click();
  await expect(page).toHaveURL(/#practice\/typing\?topic=/);
  const title = (await page.getByRole("heading", { level: 1 }).textContent())!;
  const modes = page.getByRole("region", { name: "Chế độ luyện gõ" });
  await modes.getByRole("button", { name: /^Học bài mới · / }).click();
  await expect(page).toHaveURL(/&run=1$/);
  await expect(page.getByRole("button", { name: "Thoát phiên" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Phần luyện tập" })).toBeHidden();
  const word = (await page.locator(".sh-session h2").first().textContent())!;
  await page.getByLabel("Câu trả lời").fill(word);
  await page.getByLabel("Câu trả lời").press("Enter");
  await expect(page.getByLabel("Câu trả lời")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page).not.toHaveURL(/run=1/);
  await modes.getByRole("button", { name: /Làm tiếp phiên dở/ }).click();
  await expect(page).toHaveURL(/&run=1$/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await page.getByRole("button", { name: "Tất cả chủ đề" }).click();
  await expect(page).toHaveURL(/#practice\/typing$/);
  await expect(page.getByRole("group", { name: "Chủ đề" })).toBeVisible();
});

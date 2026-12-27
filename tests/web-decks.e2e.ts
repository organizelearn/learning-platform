import { randomUUID } from "node:crypto";
import { expect, home, nav, phone, test } from "./fixtures";

test("Bộ bài trên web · Tạo, học, ghi nhanh ngay trong bài rồi sang bài tiếp theo", async ({ page }) => {
  await home(page);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Bộ bài của tôi" }).click();
  await page.getByRole("button", { name: "Tạo bộ bài mới" }).click();
  // Nothing is sent while something is missing.
  await page.getByLabel("Ngôn ngữ").selectOption("en");
  await page.getByRole("button", { name: "Lưu bộ bài" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Đặt tên cho bộ bài." })).toBeVisible();
  await page.getByLabel("Tên bộ bài").fill("Bộ thử trên web");
  await page.getByLabel("Đoạn đọc").fill("harbor — bến cảng\nanchor — mỏ neo");
  await page.getByRole("button", { name: "Tách thẻ từ đoạn đọc" }).click();
  await expect(page.getByLabel("Mặt trước thẻ 2")).toHaveValue("anchor");
  await page.getByRole("button", { name: "Câu trắc nghiệm" }).click();
  await page.getByLabel("Nội dung câu 1").fill("Tàu đậu ở đâu?");
  await page.getByLabel("Lựa chọn 1 của câu 1", { exact: true }).fill("Bến cảng");
  await page.getByLabel("Lựa chọn 2 của câu 1", { exact: true }).fill("Sân bay");
  await page.getByLabel("Đáp án đúng là lựa chọn 1 của câu 1").check();
  await page.screenshot({ path: "test-results/web-deck.png", fullPage: true });
  // A look at another screen keeps what is written.
  await nav(page, "Hôm nay");
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Bộ bài của tôi" }).click();
  await expect(page.getByLabel("Tên bộ bài")).toHaveValue("Bộ thử trên web");
  await page.getByRole("button", { name: "Lưu bộ bài" }).click();
  await expect(page.getByText("Đã lưu bộ bài.")).toBeVisible();

  await page.getByRole("button", { name: "Kho bài học" }).click();
  await page.getByRole("button", { name: "Bộ của tôi", exact: true }).click();
  await expect(page.locator(".sh-list .sh-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Bộ bài của tôi" }).click();
  await page.getByRole("button", { name: "Học ngay Bộ thử trên web" }).click();
  await expect(page.getByRole("heading", { name: "Bộ thử trên web", level: 1 })).toBeVisible();
  await expect(page.getByText("Sau khi xác nhận sẽ mở: 1 câu hỏi · 2 thẻ gõ.")).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await page.getByRole("button", { name: /Bến cảng/ }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText("Chính xác!")).toBeVisible();

  // Both are written here, and the graded answer is still on the screen afterwards.
  const panel = page.getByRole("complementary", { name: "Ghi nhanh trong bài" });
  await page.getByRole("button", { name: "Lưu từ", exact: true }).click();
  // The panel stands next to the exercise and covers none of it.
  const [side, work] = [(await panel.boundingBox())!, (await page.locator(".sh-practice").boundingBox())!];
  expect(work.x + work.width).toBeLessThanOrEqual(side.x);
  await panel.getByLabel("Từ", { exact: true }).fill("pier");
  await panel.getByLabel("Nghĩa").fill("cầu tàu");
  await panel.getByRole("button", { name: "Lưu từ này" }).click();
  await expect(panel.getByText("Đã lưu “pier”.")).toBeVisible();
  await page.screenshot({ path: "test-results/quick-panel.png" });
  await panel.getByRole("button", { name: "Ghi chú bài này" }).click();
  await panel.getByLabel("Nội dung").fill("Ôn lại từ về cảng.");
  await panel.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(panel.getByRole("region", { name: "Ghi chú của bài này" })).toContainText("Bộ thử trên web");
  await panel.getByRole("button", { name: "Đóng ghi nhanh" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("Chính xác!")).toBeVisible();
  const { words } = await (await page.request.get("/api/study")).json();
  expect(words.map((w: { card: { term: string } }) => w.card.term)).toEqual(["pier"]);

  const next = (await page.locator(".sh-next-lesson strong").textContent())!;
  await page.getByRole("button", { name: "Học bài tiếp theo" }).click();
  await expect(page.getByRole("heading", { name: next, level: 1 })).toBeVisible();
});

test("Bộ bài trên web · Máy khác lưu trước thì ghép, không ghi đè; cất rồi dùng lại trên điện thoại", async ({ device, baseURL }) => {
  const page = await device(phone);
  await home(page);
  const key = randomUUID(), headers = { Origin: baseURL! };
  const card = (term: string, meaning: string) => ({ id: "card-" + randomUUID(), term, meaning });
  const first = card("một", "1"), value = { title: "Bộ hai máy", lang: "vi", reading: "", cards: [first], questions: [] };
  const { owner } = await (await page.request.get("/api/study?decks")).json();
  const post = async (baseVersion: number, value: object) => {
    const r = await page.request.post("/api/study?my", { headers, data: { op: "deck", id: randomUUID(), baseVersion, key, owner, value } });
    expect(r.status(), await r.text()).toBe(200);
  };
  await post(0, value);
  await nav(page, "Bài học");
  await page.getByRole("button", { name: "Bộ bài của tôi" }).click();
  await page.getByRole("button", { name: "Sửa Bộ hai máy" }).click();
  await page.getByLabel("Tên bộ bài").fill("Bộ sửa trên web");
  await post(1, { ...value, cards: [first, card("hai", "2")] });
  await page.getByRole("button", { name: "Lưu bộ bài" }).click();
  await page.getByRole("button", { name: "Ghép với bản mới" }).click();
  await expect(page.getByLabel("Mặt trước thẻ 2")).toHaveValue("hai");
  await expect(page.getByLabel("Tên bộ bài")).toHaveValue("Bộ sửa trên web");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: "test-results/web-deck-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Lưu bộ bài" }).click();
  await expect(page.getByText("Đã lưu bộ bài.")).toBeVisible();
  const stored = await (await page.request.get("/api/study?deck=" + key)).json();
  expect([stored.version, stored.value.title, stored.value.cards.length]).toEqual([3, "Bộ sửa trên web", 2]);

  await page.getByRole("button", { name: "Sửa Bộ sửa trên web" }).click();
  // The question starts on the safe answer, and Escape is the same as that one.
  const ask = page.getByRole("dialog", { name: /^Cất bộ này khỏi phần Bài học/ });
  await page.getByRole("button", { name: "Cất bộ bài" }).click();
  await expect(ask.getByRole("button", { name: "Giữ lại" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  await page.getByLabel("Tên bộ bài").fill("Đổi rồi bỏ");
  await page.getByRole("button", { name: "Bộ bài của tôi" }).last().click();
  await page.getByRole("dialog", { name: "Bỏ phần chưa lưu của bộ bài này?" }).getByRole("button", { name: "Bỏ thay đổi" }).click();
  await page.getByRole("button", { name: "Sửa Bộ sửa trên web" }).click();
  await page.getByRole("button", { name: "Cất bộ bài" }).click();
  await ask.getByRole("button", { name: "Cất bộ này" }).click();
  await expect(page.getByText("Đã cất bộ bài.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Học ngay/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Sửa Bộ sửa trên web" }).click();
  await page.getByRole("button", { name: "Dùng lại bộ này" }).click();
  await page.getByRole("button", { name: "Học ngay Bộ sửa trên web" }).click();
  await expect(page.getByRole("heading", { name: "Bộ sửa trên web", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Lưu từ", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: "test-results/lesson-mobile.png", fullPage: true });
});

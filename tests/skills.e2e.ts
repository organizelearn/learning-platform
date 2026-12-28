import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { nav, expect, home, phone, test, practise } from "./fixtures";

const key = "11111111-2222-4333-8444-555555555555", topic = "topic-deck-" + key;
const id = (kind: string, n: number) => `${kind}-00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const words = [
  ["decide", "quyết định", "They decide today.", { wordFamily: ["decision"], synonyms: ["choose"], collocations: ["decide on a plan"] }],
  ["store", "lưu trữ", "We store the goods.", { wordFamily: ["storage"], synonyms: ["keep"], collocations: ["store data"] }],
  ["deliver", "giao hàng", "They deliver on Monday.", {}],
] as const;
const value = {
  title: "Bộ kỹ năng thử", lang: "en", reading: "They decide today. We store the goods in a warehouse.",
  cards: words.map(([term, meaning, context, more], i) => ({ id: id("card", i), term, meaning, context, ...more })),
  questions: [
    { id: id("ask", 1), type: "choice", prompt: "Where are the goods?", choices: ["In a warehouse", "At home"], answer: "In a warehouse", explanation: "Câu cuối của đoạn" },
    { id: id("ask", 2), type: "choice", prompt: "When do they decide?", choices: ["Today", "Tomorrow"], answer: "Today" },
    { id: id("ask", 3), type: "choice", prompt: "She go to work.", choices: ["She", "go", "to work"], answer: "go", explanation: "Sửa thành goes", skill: "error" },
    { id: id("ask", 4), type: "choice", prompt: "What time is it?", choices: ["At nine", "At ten"], answer: "At nine", skill: "listening", listen: "The shop opens at nine." },
    { id: id("ask", 5), type: "choice", prompt: "Who opens it?", choices: ["The owner", "The guard"], answer: "The owner", skill: "listening", listen: "The owner opens the door." },
    { id: id("ask", 6), type: "fill", prompt: "We ____ the goods.", answer: "store" },
  ],
};
// A machine with one English voice, or with none. What was read aloud is kept in `spoken`.
const voices = (page: Page, on: boolean) =>
  page.addInitScript((on) => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    const voice = { lang: "en-US", name: "Thử" };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => (on ? [voice] : []), addEventListener() {}, removeEventListener() {}, cancel() {}, speak: (u: { text: string }) => spoken.push(u.text),
    } });
  }, on);
async function prepare(page: Page, baseURL: string, learn = true) {
  await home(page);
  const headers = { Origin: baseURL };
  const { digest, owner } = await (await page.request.get("/api/study")).json();
  const saved = await page.request.post("/api/study?my", { headers, data: { op: "deck", id: randomUUID(), baseVersion: 0, key, owner, value } });
  expect(saved.status(), await saved.text()).toBe(200);
  if (learn) {
    const done = await page.request.post("/api/study", { headers, data: { id: randomUUID(), topicId: topic, digest, kind: "complete", deckVersion: 1 } });
    expect(done.status(), await done.text()).toBe(200);
  }
  await page.reload();
  // As in home(): a click before React is ready is lost.
  await page.getByText("Kho thử trên máy").waitFor();
  await practise(page, "Kỹ năng & Trò chơi");
  await expect(page.getByRole("heading", { name: "Kỹ năng & Trò chơi" })).toBeVisible();
  await page.getByRole("button", { name: "Tiếng Anh", exact: true }).click();
}
const start = (page: Page, name: string) => page.getByRole("button", { name: "Bắt đầu " + name, exact: true });
const events = async (page: Page) => (await (await page.request.get("/api/study")).json()).events as { kind: string; correct?: boolean; questionId?: string; practice?: { mode: string } }[];

test("Kỹ năng · Chưa học thì chỉ ra bài cần học, thiếu dữ liệu và thiếu giọng đọc nói rõ điều kiện", async ({ page, baseURL }) => {
  await voices(page, false);
  await prepare(page, baseURL!, false);
  // Nothing that is missing stands between the exercises that can start.
  await expect(page.getByRole("region", { name: "Từ vựng" })).toHaveCount(0);
  const waiting = page.locator("details").filter({ hasText: "Chưa sẵn sàng" });
  // With nothing to start, what is missing is open already.
  await expect(waiting).toHaveAttribute("open", "");
  await expect(waiting.getByRole("listitem").filter({ hasText: "Từ cùng họ" })).toContainText("Học trước bài “Bộ kỹ năng thử”");
  await expect(waiting.getByRole("listitem").filter({ hasText: "Ngữ pháp" })).toContainText("Chưa bài nào có dữ liệu cho dạng này");
  await waiting.getByRole("button", { name: "Mở bài Bộ kỹ năng thử cho Từ cùng họ" }).click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  await practise(page, "Kỹ năng & Trò chơi");
  await expect(start(page, "Từ cùng họ")).toBeVisible();
  await expect(page.getByRole("region", { name: "Nghe" })).toHaveCount(0);
  await waiting.locator("summary").click();
  await expect(waiting.getByRole("listitem").filter({ hasText: "Nghe hiểu" })).toContainText("Máy này chưa có giọng đọc tiếng Anh");
  await expect(waiting.getByRole("button", { name: /Bắt đầu/ })).toHaveCount(0);
  await expect(start(page, "Đọc hiểu")).toBeVisible();
  await expect(waiting.getByRole("listitem").filter({ hasText: "Thử thách tốc độ" })).toContainText("Trò chơi đang tắt");
});

test("Kỹ năng · Đoán nghĩa, từ cùng họ, nghe, đọc, tìm lỗi rồi luyện lại đúng câu sai", async ({ page, baseURL }) => {
  await voices(page, true);
  await prepare(page, baseURL!);
  const next = page.getByRole("button", { name: "Tiếp", exact: true });
  const right: Record<string, string> = Object.fromEntries(words.map(([term, meaning]) => [term, meaning]));
  const term = page.locator(".sh-card h2");
  // Meaning by its sentence. The first answer is lost on the way and sent again with the same ID.
  await start(page, "Đoán nghĩa theo câu").click();
  let lost = false;
  await page.route("**/api/study", async (route) => {
    if (route.request().method() !== "POST" || lost) return route.continue();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await expect(page.locator(".sh-context mark")).toHaveText((await term.textContent())!);
  await page.getByRole("button", { name: right[(await term.textContent())!] }).click();
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect(page.getByText("Chính xác")).toBeVisible();
  await next.click();
  const missed = (await term.textContent())!;
  await page.locator(".sh-option").filter({ hasNotText: right[missed] }).first().click();
  await expect(page.getByText("Chưa đúng")).toBeVisible();
  await next.click();
  for (let i = 0; i < 2; ++i) {
    await page.getByRole("button", { name: right[(await term.textContent())!] }).click();
    await next.click();
  }
  await expect(page.getByText("2/3")).toBeVisible();
  await expect(page.getByText("Kết quả này không đổi lịch ôn thẻ")).toBeVisible();
  await expect(page.getByRole("button", { name: "Luyện lại 1 từ khó" })).toBeVisible();
  expect((await events(page)).filter((e) => e.practice?.mode === "meaning").length).toBe(4);
  await page.getByRole("button", { name: "Xong" }).click();

  // Only the two cards that have a word family.
  await start(page, "Từ cùng họ").click();
  await expect(page.getByText("0/2 từ đã nhớ")).toBeVisible();
  await page.getByRole("button", { name: (await term.textContent()) === "decide" ? "decision" : "storage" }).click();
  await expect(page.getByText("Chính xác")).toBeVisible();
  await next.click();
  await page.getByRole("button", { name: "Tạm dừng" }).click();
  await page.getByRole("button", { name: "Thoát phiên" }).click();

  // Listening again and again, the words only after the answer.
  await start(page, "Nghe hiểu").click();
  for (const last of [false, true]) {
    await page.getByRole("button", { name: "Nghe", exact: true }).click();
    await page.getByRole("button", { name: "Nghe", exact: true }).click();
    const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
    expect(spoken.at(-1)).toBe(spoken.at(-2));
    await expect(page.getByText(spoken.at(-1)!)).toHaveCount(0);
    await page.getByRole("button", { name: /At nine|The owner/ }).click();
    await page.getByRole("button", { name: "Nộp đáp án" }).click();
    await expect(page.getByText(spoken.at(-1)!)).toBeVisible();
    await page.getByRole("button", { name: last ? "Xem tổng kết" : "Câu tiếp theo" }).click();
  }
  await expect(page.getByText("Đúng 2/2 câu.")).toBeVisible();
  await page.getByRole("button", { name: "Về các kỹ năng" }).click();

  // Reading with the passage and a word looked up in it. One answer is wrong.
  await start(page, "Đọc hiểu").click();
  await page.getByRole("group", { name: "Tra từ trong đoạn" }).getByRole("button", { name: "store" }).click();
  await expect(page.getByRole("status").filter({ hasText: "lưu trữ" })).toBeVisible();
  for (const last of [false, true]) {
    await page.getByRole("button", { name: /At home|Today/ }).click();
    await page.getByRole("button", { name: "Nộp đáp án" }).click();
    await page.getByRole("button", { name: last ? "Xem tổng kết" : "Câu tiếp theo" }).click();
  }
  await expect(page.getByText("Đúng 1/2 câu.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Kết quả từng câu" })).toContainText("Chưa đúng · In a warehouse");
  await page.screenshot({ path: "test-results/skills-result.png", fullPage: true });
  await page.getByRole("button", { name: "Mở bài gốc" }).first().click();
  await expect(page.getByRole("heading", { name: "Bộ kỹ năng thử" })).toBeVisible();

  // The mistake waits in its own group until it is done right.
  await practise(page, "Kỹ năng & Trò chơi");
  await expect(page.getByRole("listitem").filter({ hasText: "Điểm yếu · Bộ kỹ năng thử" })).toBeVisible();
  await page.screenshot({ path: "test-results/skills.png", fullPage: true });
  await start(page, "Câu sai · Đọc hiểu").click();
  await expect(page.getByText("Câu 1/1")).toBeVisible();
  await page.getByRole("button", { name: /In a warehouse/ }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await page.getByRole("button", { name: "Xem tổng kết" }).click();
  await page.getByRole("button", { name: "Về các kỹ năng" }).click();
  await expect(start(page, "Câu sai · Đọc hiểu")).toHaveCount(0);
  await start(page, "Tìm lỗi").click();
  await expect(page.getByText("Chọn phần sai trong câu.")).toBeVisible();
  await page.getByRole("button", { name: "B go", exact: true }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText("Sửa thành goes")).toBeVisible();
});

test("Kỹ năng · Đặt mục tiêu, thử thách tốc độ và luyện lại từ sai trên màn hình điện thoại", async ({ device, baseURL }) => {
  const page = await device(phone);
  await voices(page, true);
  await prepare(page, baseURL!);
  await nav(page, "Hôm nay");
  await expect(page.getByText("Chuỗi dài nhất 1 ngày")).toBeVisible();
  await page.getByRole("button", { name: "Đặt mục tiêu ngày" }).click();
  await page.getByLabel("Mục tiêu mỗi ngày").selectOption("5");
  await page.getByLabel(/Trò chơi ghép cặp/).check();
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  await expect(page.getByText("Đã lưu.")).toBeVisible();
  await nav(page, "Hôm nay");
  await expect(page.getByText("1/5 mục")).toBeVisible();
  await expect(page.getByText("0/5 ngày")).toBeVisible();
  await practise(page, "Kỹ năng & Trò chơi");
  await page.getByRole("button", { name: "Tiếng Anh", exact: true }).click();
  const before = (await events(page)).length;
  await start(page, "Thử thách tốc độ").click();
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  const field = page.getByLabel("Chép lại từ"), shown = page.locator(".sh-card h2");
  // Enter that only picks a character of an input method is not an answer.
  await field.fill("x");
  await field.dispatchEvent("keydown", { key: "Enter", keyCode: 229, isComposing: true, bubbles: true });
  await expect(page.getByRole("timer")).toContainText("đúng 0/0");
  await field.press("Enter");
  for (let i = 0; i < 3; ++i) {
    await field.fill((await shown.textContent())!);
    await field.press("Enter");
  }
  await expect(page.getByRole("timer")).toContainText("đúng 3/4");
  await page.getByRole("button", { name: "Kết thúc sớm" }).click();
  await expect(page.getByText("75%")).toBeVisible();
  await expect.poll(async () => (await (await page.request.get("/api/study")).json()).game).toMatchObject({ plays: 1, xp: 13, best: { en: { accuracy: 75 } } });
  // Copying adds nothing to the history, the schedule or the goal of the day.
  expect((await events(page)).length).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Luyện lại 1 từ sai" }).click();
  await expect(page.getByText("Nhớ từ nghĩa")).toBeVisible();
  await expect(page.getByText("0/1 từ đã nhớ")).toBeVisible();
});

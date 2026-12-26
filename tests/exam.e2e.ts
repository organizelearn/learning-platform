import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { home, test, expect, phone } from "./fixtures";

const events = async (page: import("@playwright/test").Page) =>
  (await (await page.request.get("/api/study")).json()).events;
async function learn(page: import("@playwright/test").Page, title: string) {
  await page.getByRole("button", { name: "Kho bài học" }).first().click();
  await page.getByRole("searchbox").fill(title);
  await page.locator(".sh-list .sh-row").first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
}

test("TC-14, TC-15 · Tạo đề cương, thi thử, hết giờ một điểm, xem câu sai", async ({ page, folder }) => {
  await home(page);
  await page.getByRole("button", { name: "Tiến độ" }).click();
  await expect(page.getByText("Chưa có dữ liệu").first()).toBeVisible();
  await page.getByRole("button", { name: "Kỳ thi" }).click();
  await page.getByRole("button", { name: "Thêm đề cương" }).click();
  await page.getByLabel("Tên kỳ thi").fill("Kiểm tra tổng hợp");
  await page.getByLabel("Tổ chức").fill("Tự đặt");
  await page.getByLabel("Mã kỳ thi").fill("T-1");
  await page.getByLabel("Nguồn công khai").fill("https://example.com/syllabus");
  await page.getByLabel("Loại thi").selectOption("mixed");
  await page.getByLabel("Tên phần").fill("Tất cả");
  await page.getByLabel("Số câu thi thử").fill("4");
  for (const group of ["TOEIC 225", "HSK 1", "FIFO", "IELTS"]) {
    const select = page.getByLabel("Thêm cả mốc");
    const value = await select
      .locator("option")
      .evaluateAll((all, g) => (all as HTMLOptionElement[]).map((o) => o.value).find((v) => v.startsWith(g))!, group);
    await select.selectOption(value);
  }
  await page.getByLabel("Trọng số %").fill("90");
  await expect(page.getByText("cần đúng 100%")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xem thay đổi" })).toBeDisabled();
  await page.getByLabel("Trọng số %").fill("100");
  await expect(page.getByText("4 bài có câu trắc nghiệm")).toBeVisible();
  await page.screenshot({ path: "test-results/outline.png", fullPage: true });
  await page.getByRole("button", { name: "Xem thay đổi" }).click();
  await expect(page.getByText("Tạo đề cương “Kiểm tra tổng hợp”")).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận lưu" }).click();

  await page.getByRole("button", { name: "Thi thử 60 phút" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  const questions = page.locator(".sh-exam > li");
  await expect(questions).toHaveCount(4);
  const right = ["A visitor pass", "Trẻ sống với ông bà", "林", "A"];
  const wrong = ["A room key", "Hai nhóm bằng nhau", "安", "B"];
  const pick = async (n: number, list: string[]) => {
    const options = questions.nth(n).locator(".sh-option");
    for (let i = 0; i < (await options.count()); ++i) {
      const text = (await options.nth(i).innerText()).split("\n").at(-1)!.trim();
      if (list.includes(text)) return options.nth(i).click();
    }
    throw Error("Không thấy lựa chọn");
  };
  await pick(0, right);
  await pick(1, right);
  await pick(2, wrong);
  await expect(page.getByText("Đã chọn 3/4 câu")).toBeVisible();
  await page.screenshot({ path: "test-results/mock.png", fullPage: true });
  // Leave and come back: the choices are on the server.
  await expect(async () => {
    const [run] = (await (await page.request.get("/api/study")).json()).runs;
    const saved = await (await page.request.get("/api/study?run=" + run.id)).json();
    expect(Object.keys(saved.answers)).toHaveLength(3);
    expect(JSON.stringify(saved)).not.toContain("explanation");
  }).toPass();
  await page.getByRole("button", { name: "Rời trang" }).click();
  await page.getByRole("button", { name: "Làm tiếp" }).click();
  await expect(page.locator(".sh-option[aria-pressed=true]")).toHaveCount(3);
  await page.getByRole("button", { name: "Rời trang" }).click();

  // Move the deadline a few seconds ahead instead of waiting an hour.
  const docs = path.join(folder, "docs");
  const dir = path.join(docs, (await readdir(docs)).find((d) => d.startsWith("run__"))!);
  const file = path.join(dir, (await readdir(dir))[0]);
  const doc = JSON.parse(await readFile(file, "utf8"));
  doc.value.deadline = new Date(Date.now() + 4000).toISOString();
  await writeFile(file, JSON.stringify(doc));
  await page.getByRole("button", { name: "Làm tiếp" }).click();
  await expect(page.getByText("Cần xem lại: 2 câu")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("50%", { exact: true })).toBeVisible();
  await page.getByLabel("Loại lỗi").first().selectOption("reading");
  await expect(page.getByLabel("Loại lỗi").first()).toHaveValue("reading");
  await expect(page.getByText("50%", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/mock-result.png", fullPage: true });
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(page.getByText("2 câu cần xem")).toBeVisible();
});

test("TC-13, TC-16, TC-21 · Lab chưa đạt, hai nhánh câu, báo cáo và đưa bài vào lộ trình", async ({ page, device }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const { hostname, protocol } = new URL(r.url());
    if (protocol.startsWith("http") && hostname !== "127.0.0.1") outside.push(r.url());
  });
  await home(page);
  await learn(page, "Gia đình");
  await page.getByRole("button", { name: "Thực hành" }).click();
  await page.getByLabel("So sánh đúng chiều 10 lớn hơn 6.").check();
  await page.getByRole("button", { name: "Lưu lần thử" }).click();
  await expect(page.getByText("1/2 mục · Chưa đạt")).toBeVisible();

  await page.getByRole("button", { name: "Câu", exact: true }).click();
  await page.getByLabel("Nhánh").selectOption("academic");
  const shown = await page.locator(".sh-line").innerText();
  await page.getByLabel("Câu của bạn").fill(shown.toLowerCase().replace(/[.,]/g, ""));
  await page.getByRole("button", { name: "Nộp câu" }).click();
  await expect(page.getByText("Khớp 100%")).toBeVisible();
  await page.getByLabel("Nhánh").selectOption("general");
  await page.getByLabel("Cách luyện câu").selectOption("vi");
  await page.getByLabel("Câu của bạn").fill("Một cách dịch của riêng tôi");
  await page.getByRole("button", { name: "So với mẫu" }).click();
  await expect(page.getByText("Có nhiều cách dịch đúng")).toBeVisible();
  await page.getByRole("button", { name: "Xem lời giải của bài" }).click();
  await expect(page.locator(".sh-sheet h2").first()).toBeVisible();
  await page.getByRole("button", { name: "Tôi dịch đạt" }).click();
  await expect(page.getByText("bạn tự chấm đạt")).toBeVisible();
  await page.screenshot({ path: "test-results/passage.png", fullPage: true });
  const saved = (await events(page)) as { kind: string; topicId: string; correct?: boolean; passage?: { branch: string } }[];
  expect(new Set(saved.map((e) => e.topicId)).size).toBe(1);
  expect(saved.filter((e) => e.kind === "complete")).toHaveLength(1);
  expect(saved.filter((e) => e.passage).map((e) => e.passage!.branch).sort()).toEqual(["academic", "general"]);
  expect(saved.find((e) => e.passage?.branch === "general")!.correct).toBeUndefined();

  await page.getByRole("button", { name: "Tiến độ" }).click();
  await page.getByLabel("Phạm vi").selectOption("track:IELTS");
  const axis = (name: string) => page.locator(".sh-axes > div").filter({ hasText: name }).first();
  await expect(axis("Độ phủ")).toContainText("1/");
  await expect(axis("Thực hành")).toContainText("0%");
  await expect(axis("Ghi nhớ")).toContainText("Chưa có dữ liệu");
  await expect(axis("Thi thử")).toContainText("Chưa có dữ liệu");
  await page.screenshot({ path: "test-results/report.png", fullPage: true });
  await page.locator(".sh-rows input[type=checkbox]").first().check();
  await page.getByRole("button", { name: "Đưa 1 bài vào hôm nay" }).click();
  await expect(page.getByRole("heading", { name: /Lộ trình/ }).first()).toBeVisible();
  // Still a draft.
  expect((await (await page.request.get("/api/study")).json()).plan).toBeFalsy();
  await page.screenshot({ path: "test-results/report-plan.png", fullPage: true });
  expect(outside).toEqual([]);

  const mobile = await device(phone);
  await home(mobile);
  await mobile.getByRole("button", { name: "Tiến độ" }).last().click();
  await expect(mobile.getByText("Độ phủ")).toBeVisible();
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await mobile.screenshot({ path: "test-results/report-mobile.png", fullPage: true });
});

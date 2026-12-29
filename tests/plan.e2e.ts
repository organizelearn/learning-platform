import type { Page } from "@playwright/test";
import { home, test, expect, phone, nav } from "./fixtures";
import { randomUUID } from "node:crypto";

const openPlan = async (page: Page) => {
  await home(page);
  await page.getByRole("button", { name: "Lộ trình", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lộ trình" })).toBeVisible();
};
const addGoal = async (page: Page, name: string, template: string) => {
  await page.getByLabel("Tên mục tiêu").fill(name);
  await page.getByLabel("Bắt đầu từ").selectOption({ label: template });
};
const confirm = async (page: Page) => {
  await page.getByRole("button", { name: /^Xem \d+ thay đổi$/ }).click();
  await page.getByRole("button", { name: "Xác nhận lưu" }).click();
};
const plan = async (page: Page) =>
  (await (await page.request.get("/api/study")).json()).plan;

test("TC-10 · Sao chép mẫu, dùng chung bài, khóa, ngày thi, hai thiết bị và khôi phục", async ({
  page,
  device,
}) => {
  await openPlan(page);
  await addGoal(page, "Nền tảng", "Một phiên học hàng đợi");
  await expect(page.getByText(/Chưa hỗ trợ lab/)).toBeVisible();
  await page.getByLabel("Ngày thi (nếu có)").fill("2099-06-01");
  await page.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await page.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await addGoal(page, "Vận hành", "Một phiên học hàng đợi");
  await page.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await expect(page.locator(".sh-step")).toHaveCount(1);
  for (const word of ["quay le tan", "ban trong"]) {
    await page.getByLabel("Tìm bài để thêm").fill(word);
    await page.locator(".sh-list .sh-row").first().click();
  }
  await page.getByLabel("Tìm bài để thêm").fill("");
  await expect(page.locator(".sh-step")).toHaveCount(3);

  // The first save succeeds but its response is lost.
  const ids: string[] = [];
  await page.route("**/api/study?plan", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    ids.push(route.request().postDataJSON().id);
    if (ids.length > 1) return route.continue();
    expect((await route.fetch()).ok()).toBe(true);
    return route.abort("failed");
  });
  await confirm(page);
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect(page.getByText("đang dùng bản 1")).toBeVisible();
  await expect(page.locator(".sh-confirm")).toHaveCount(0);
  expect(ids[0]).toBe(ids[1]);
  const first = await plan(page);
  expect(first.version).toBe(1);
  expect(first.plan.steps[0].goalIds).toHaveLength(2);

  // Locked: its own buttons are off and a neighbour cannot cross it.
  await page.getByRole("button", { name: "Khóa: Quầy lễ tân" }).click();
  await expect(
    page.getByRole("button", { name: "Đưa lên: Quầy lễ tân" }),
  ).toBeDisabled();
  await confirm(page);
  await expect(page.getByText("đang dùng bản 2")).toBeVisible();
  await page.getByRole("button", { name: "Đưa lên: Bàn trống" }).click();
  await expect(page.getByText(/“Quầy lễ tân” đang khóa/)).toBeVisible();
  await page.screenshot({ path: "test-results/plan.png", fullPage: true });

  await page.getByRole("button", { name: "Đổi ngày thi" }).first().click();
  await page.getByLabel("Ngày thi mới của Nền tảng").fill("2099-07-01");
  await page
    .getByRole("button", { name: "Xác nhận đổi 01/06/2099 → 01/07/2099" })
    .click();
  await expect(page.getByText("đang dùng bản 3")).toBeVisible();

  // A phone saves version 4 while the desktop still edits version 3.
  await page.getByLabel("Ưu tiên của Nền tảng").selectOption("3");
  const mobile = await device(phone);
  await openPlan(mobile);
  await mobile.getByText("Phút học mỗi ngày").click();
  await mobile.getByLabel("Thứ hai").fill("45");
  await mobile.getByRole("button", { name: /^Xem 1 thay đổi$/ }).click();
  await mobile.screenshot({ path: "test-results/plan-mobile.png" });
  await mobile.getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(mobile.getByText("đang dùng bản 4")).toBeVisible();
  expect(
    await mobile.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  for (const width of [768, 901]) {
    await mobile.setViewportSize({ width, height: 790 });
    expect(
      await mobile.evaluate(() => {
        const bar = document.querySelector(".sh-bar > div")!;
        return bar.scrollWidth - bar.clientWidth;
      }),
    ).toBeLessThanOrEqual(0);
  }
  await mobile.close();
  if (await page.getByRole("button", { name: /^Xem 1 thay đổi$/ }).isVisible())
    await confirm(page);
  await expect(page.getByText(/đã có bản 4 từ nơi khác/)).toBeVisible();
  expect((await plan(page)).version).toBe(4);
  await page.getByRole("button", { name: "Áp bản nháp lên bản 4" }).click();
  await page.getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(page.getByText("đang dùng bản 5")).toBeVisible();
  const merged = (await plan(page)).plan;
  expect(merged.goals[0].priority).toBe(3);

  await page.getByText("đang dùng bản 5").click();
  await page.getByRole("button", { name: "Xem bản 1" }).click();
  await expect(page.getByText("Mở khóa “Quầy lễ tân”")).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận khôi phục" }).click();
  await expect(page.getByText("đang dùng bản 6")).toBeVisible();
  const restored = (await plan(page)).plan;
  expect(restored.goals[0].examDate).toBe("2099-07-01");
  expect(restored.steps).toEqual(first.plan.steps);

  await nav(page, "Hôm nay");
  await expect(page.getByText("Bài tiếp theo trong lộ trình")).toBeVisible();
});

test("Hai máy lưu cùng lúc chỉ một bản thắng, máy chủ tự kiểm khóa", async ({
  request,
  baseURL,
}) => {
  const headers = { Origin: baseURL! };
  const goal = randomUUID();
  const current = {
    version: 0,
    plan: {
      goals: [{ id: goal, name: "Một", type: "language", priority: 2 }],
      steps: [],
      budget: Array(7).fill(30),
    },
  };
  const input = (minutes: number) => ({
    op: "save",
    id: randomUUID(),
    baseVersion: current.version,
    unlocked: [],
    plan: { ...current.plan, budget: Array(7).fill(minutes) },
  });
  const post = (data: unknown, from = headers) =>
    request.post("/api/study?plan", { headers: from, data });
  const [a, b] = [input(11), input(12)];
  const codes = await Promise.all([post(a), post(b)].map(async (r) => (await r).status()));
  expect(codes.sort()).toEqual([200, 409]);
  expect((await post(a, { Origin: "https://example.org" })).status()).toBe(403);
  expect((await post({ ...a, version: 9 })).status()).toBe(400);
  const { plan: now } = await (await request.get("/api/study")).json();
  expect(now.version).toBe(current.version + 1);
  const winner = now.id === a.id ? a : b;
  const again = await post(winner);
  expect((await again.json()).version).toBe(now.version);
  expect((await post({ ...winner, unlocked: ["topic-queue"] })).status()).toBe(409);
});

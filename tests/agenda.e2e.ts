import { home, test, expect } from "./fixtures";
import { randomUUID } from "node:crypto";

test("TC-11 · Xem trước, áp dụng, giảm phút, hoàn tác ở Hôm nay", async ({
  page,
  baseURL,
}) => {
  const get = async () => (await page.request.get("/api/study")).json();
  const headers = { Origin: baseURL! };
  const goal = randomUUID();
  const { items, today } = await get();
  const step = (topicId: string, extra = {}) => ({
    topicId,
    goalIds: [goal],
    minutes: 30,
    locked: false,
    ...extra,
  });
  const [a, c, d] = items
    .filter((i: { track: string }) => i.track === "TOEIC")
    .map((i: { id: string }) => i.id);
  const saved = await page.request.post("/api/study?plan", {
    headers,
    data: {
      op: "save",
      id: randomUUID(),
      baseVersion: 0,
      unlocked: [],
      plan: {
        goals: [{ id: goal, name: "TOEIC", type: "language", priority: 3 }],
        steps: [step(a, { minutes: 20, locked: true, date: today }), step(c), step(d)],
        budget: Array(7).fill(90),
      },
    },
  });
  expect(saved.status()).toBe(200);
  await home(page);
  const box = page.getByRole("region", { name: "Lịch hôm nay" });
  await expect(box.getByText("80 phút trong 90 phút")).toBeVisible();
  await box.getByRole("button", { name: "Áp dụng lịch này" }).click();
  await expect(box.getByRole("heading", { name: "Lịch hôm nay" })).toBeVisible();
  await box.getByLabel("Số phút").fill("30");
  await expect(box.getByText(/Sẽ bỏ khỏi hôm nay: “.+”, “.+”/)).toBeVisible();
  await box.getByText("Để lại sau: 2 việc").click();
  await expect(box.getByText(/Thiếu 20 phút/).first()).toBeVisible();
  await page.screenshot({ path: "test-results/agenda.png", fullPage: true });
  await box.getByRole("button", { name: "Hủy" }).click();
  expect((await get()).plan.version).toBe(2);
  await box.getByLabel("Số phút").fill("10");
  await expect(box.getByRole("alert")).toContainText("cần 20 phút");
  await expect(box.getByRole("button", { name: "Áp dụng lịch này" })).toBeDisabled();
  await box.getByLabel("Số phút").fill("30");
  await box.getByRole("button", { name: "Áp dụng lịch này" }).click();
  await expect(box.getByText("20 phút trong 30 phút")).toBeVisible();
  await box.getByRole("button", { name: "Hoàn tác lần xếp lịch" }).click();
  await expect(box.getByText("80 phút trong 90 phút")).toBeVisible();
  const { plan } = await get();
  expect(plan.version).toBe(4);
  expect(plan.plan.agenda.items).toHaveLength(3);
  // A settled day is one line until it is opened.
  await page.reload();
  await expect(box.getByText("0/3 việc · 80 phút")).toBeVisible();
  await expect(box.getByLabel("Số phút")).toBeHidden();
  await box.getByRole("heading", { name: "Lịch hôm nay" }).click();
  await expect(box.getByLabel("Số phút")).toBeVisible();
});

import { home, test, expect, phone } from "./fixtures";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";

test("Điện thoại học và gõ Hán tự, desktop đọc lại lịch sử", async ({
  page,
  device,
}) => {
  await page.setViewportSize({ width: 1366, height: 920 });
  await home(page);
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/today.png", fullPage: true });
  await page.getByRole("button", { name: "Cài ứng dụng" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  const mobile = await device(phone);
  await home(mobile);
  await expect(mobile.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  await mobile.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await mobile.getByRole("button", { name: "Kho bài học" }).click();
  await mobile.getByRole("searchbox").fill("ni hao");
  await mobile
    .getByRole("button", { name: /Chào hỏi.*HSK 1 · Bài 01/ })
    .first()
    .click();
  await mobile.getByRole("button", { name: "Xác nhận đã học" }).click();
  await mobile.locator(".sh-option").filter({ hasText: "林" }).click();
  await mobile.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(mobile.getByText(/Chính xác!/)).toBeVisible();
  await mobile.getByRole("button", { name: "Luyện gõ" }).click();
  const field = mobile.getByPlaceholder("Nhập chữ Hán");
  await field.fill("你好");
  await field.dispatchEvent("compositionstart");
  await field.press("Enter");
  await expect(field).toBeEnabled();
  await field.dispatchEvent("compositionend");
  await field.press("Enter");
  await expect(mobile.getByText(/Chính xác!/)).toBeVisible();
  expect(
    await mobile.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await mobile.close();
  await page.reload();
  await page.getByRole("button", { name: "Tiến độ" }).click();
  await page.getByRole("button", { name: "Lịch sử" }).click();
  await expect(
    page.getByText(/1 bài đã học · 1 lượt trắc nghiệm · 1 lượt luyện gõ/),
  ).toBeVisible();
  await page.locator("summary").first().click();
  await expect(page.getByText("你好").first()).toBeVisible();
  await page.getByRole("button", { name: "Kho bài học" }).click();
  await page.getByRole("searchbox").fill("gia dinh");
  await page
    .getByRole("button", { name: /Gia đình.*IELTS Đến 3.5/ })
    .first()
    .click();
  await page.getByRole("button", { name: "General Training" }).click();
  await expect(
    page.getByRole("button", { name: "General Training" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: "test-results/reading.png" });
});

test("TC-07 · Chấm ở máy chủ, không lộ khóa, chống ghi trùng", async ({
  request,
  baseURL,
}) => {
  const r = await request.get("/api/study?topic=topic-queue");
  expect(r.status()).toBe(200);
  const { lesson, digest } = await r.json();
  expect(JSON.stringify(lesson)).not.toContain('"answer"');
  expect(r.headers()["cache-control"]).toContain("no-store");
  const data = {
    id: randomUUID(),
    topicId: "topic-queue",
    digest,
    kind: "complete",
  };
  const headers = { Origin: baseURL! };
  const post = () => request.post("/api/study", { headers, data });
  expect(
    (
      await request.post("/api/study", {
        data,
        headers: { Origin: "https://example.org" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/study", {
        headers,
        data: { ...data, correct: true },
      })
    ).status(),
  ).toBe(400);
  const [a, b] = await Promise.all([post(), post()]);
  expect(a.status()).toBe(200);
  expect(await a.json()).toEqual(await b.json());
  expect(
    (
      await request.post("/api/study", {
        headers,
        data: { ...data, kind: "quiz", response: "A" },
      })
    ).status(),
  ).toBe(409);
  const dashboard = await (await request.get("/api/study")).json();
  expect(
    dashboard.events.filter((x: { id: string }) => x.id === data.id),
  ).toHaveLength(1);
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/hoc");
  for (const icon of manifest.icons)
    expect((await request.get(icon.src)).ok()).toBe(true);
});

test("Mất phản hồi khi gõ Anh, Gửi lại chỉ lưu một lượt", async ({ page }) => {
  await home(page);
  await page.getByRole("button", { name: "Kho bài học" }).click();
  await page.getByRole("searchbox").fill("quay le tan");
  await page.getByRole("button", { name: /Quầy lễ tân.*TOEIC 225/ }).first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await page.getByRole("button", { name: "Luyện gõ" }).click();
  const ids: string[] = [];
  await page.route("**/api/study", async route => {
    if (route.request().method() !== "POST") return route.continue();
    ids.push(route.request().postDataJSON().id);
    if (ids.length === 1) {
      const ack = await route.fetch();
      expect(ack.ok()).toBe(true);
      return route.abort("failed");
    }
    return route.continue();
  });
  await page.getByPlaceholder("Gõ từ hoặc cụm từ").fill("Reception  desk");
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect(page.getByText(/Chính xác!/)).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
  const { events } = await (await page.request.get("/api/study")).json();
  expect(events.filter((e: { id: string }) => e.id === ids[0])).toHaveLength(1);
});

test("Ôn thẻ bằng bàn phím, mất phản hồi, xem hạn và sửa lượt", async ({
  page,
  device,
  baseURL,
}) => {
  await home(page);
  await page.getByRole("button", { name: "Kho bài học" }).click();
  await page.getByRole("searchbox").fill("enqueue");
  await page.getByRole("button", { name: /FIFO Demo/ }).first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  await page.getByRole("button", { name: "Kho bài học" }).first().click();
  await page.getByRole("searchbox").fill("quay le tan");
  await page.getByRole("button", { name: /TOEIC 225/ }).first().click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await expect(page.getByText("Đã học bài")).toBeVisible();
  const before = await (await page.request.get("/api/study")).json();
  const [y, m, d] = before.today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1))
    .toISOString()
    .slice(0, 10)
    .split("-")
    .reverse()
    .join("/");

  await page.getByRole("button", { name: "Ôn thẻ" }).click();
  await page.screenshot({ path: "test-results/review.png", fullPage: true });
  await page.getByRole("button", { name: /Ôn \d+ thẻ mới/ }).click();
  const posts: { id: string; response: string }[] = [];
  await page.route("**/api/study", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts.push(route.request().postDataJSON());
    if (posts.length === 1) {
      expect((await route.fetch()).ok()).toBe(true);
      return route.abort("failed");
    }
    return route.continue();
  });
  const total = Number(
    (await page.getByText(/Thẻ 1\/\d+/).textContent())!.match(/\/(\d+)/)![1],
  );
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText("Thẻ " + i + "/" + total)).toBeVisible();
    await expect(page.locator(".sh-meaning")).toHaveCount(0);
    // Grading keys do nothing until the meaning is shown.
    await page.keyboard.press("2");
    const count = posts.length;
    await page.keyboard.press("Enter");
    await expect(page.locator(".sh-meaning")).toBeFocused();
    await page.keyboard.press("Enter");
    expect(posts).toHaveLength(count);
    await page.keyboard.press("2");
    if (i === 1) {
      const again = page.getByRole("button", { name: "Gửi lại" });
      await expect(again).toBeEnabled();
      // A lost answer can only be sent again, not changed.
      await page.keyboard.press("1");
      await again.click();
    }
    await expect(page.getByText("Nhớ · Ôn lại " + tomorrow)).toBeVisible();
    if (i === 1)
      await page.screenshot({ path: "test-results/review-card.png" });
    const next = page.getByRole("button", {
      name: i < total ? "Thẻ tiếp theo" : "Xem kết quả",
    });
    await expect(next).toBeFocused();
    if (i === total) {
      await page.getByRole("button", { name: "Sửa thành Quên" }).click();
      await expect(page.getByText("Quên · Ôn lại " + tomorrow)).toBeVisible();
    }
    await next.click();
  }
  await expect(
    page.getByText("Nhớ " + (total - 1) + "/" + total + " thẻ"),
  ).toBeVisible();
  expect(posts[0].id).toBe(posts[1].id);
  expect(posts).toHaveLength(total + 2);
  await page.getByRole("button", { name: "Về danh sách thẻ" }).click();
  await expect(page.getByText("Hôm nay đã ôn xong.")).toBeVisible();

  const { events } = await (await page.request.get("/api/study")).json();
  const recalls = events.filter((e: { kind: string }) => e.kind === "recall");
  expect(recalls).toHaveLength(total + 1);
  const fix = recalls.find((e: { replaces?: string }) => e.replaces);
  const { topicId, digest, replaces } = fix;
  const second = await page.request.post("/api/study", {
    headers: { Origin: baseURL! },
    data: {
      id: randomUUID(),
      topicId,
      digest,
      kind: "recall",
      response: "remember",
      replaces,
    },
  });
  expect(second.status()).toBe(409);
  const retry = await page.request.post("/api/study", {
    headers: { Origin: baseURL! },
    data: {
      id: fix.id,
      topicId,
      digest,
      kind: "recall",
      response: fix.response,
      cardId: fix.cardId,
      replaces,
    },
  });
  expect(await retry.json()).toEqual(fix);

  const mobile = await device(phone);
  await home(mobile);
  await mobile.getByRole("button", { name: "Ôn thẻ" }).click();
  await mobile.locator("summary").filter({ hasText: tomorrow }).first().click();
  await expect(mobile.getByText(/Hạn .* · /).first()).toBeVisible();
  await mobile.screenshot({ path: "test-results/review-mobile.png" });
  expect(
    await mobile.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  for (const width of [768, 901, 1181]) {
    await mobile.setViewportSize({ width, height: 790 });
    expect(
      await mobile.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await mobile.evaluate(() => {
        const bar = document.querySelector(".sh-bar > div")!;
        return bar.scrollWidth - bar.clientWidth;
      }),
    ).toBeLessThanOrEqual(0);
    await mobile.screenshot({ path: "test-results/bar-" + width + ".png" });
  }
  await mobile.close();
});

test("Thẻ quá hạn hiện ở Hôm nay, ôn xong thì hết, lịch sử tách khỏi quiz", async ({
  page,
  folder,
}) => {
  const { digest, items } = await (await page.request.get("/api/study")).json();
  const item = items.find(
    (i: { id: string }) => i.id === "topic-zh-hsk-01-02",
  );
  // Eight days ago: read, then remembered once. It has been due for a week.
  const at = new Date(Date.now() - 8 * 86400000).toISOString();
  for (const extra of [
    { kind: "complete" },
    { kind: "recall", response: "remember", cardId: item.cardId },
  ]) {
    const receipt = {
      id: randomUUID(),
      topicId: item.id,
      digest,
      title: item.title,
      track: item.track,
      version: 1,
      revision: item.revision,
      at,
      ...extra,
    };
    await writeFile(
      path.join(folder, receipt.id + ".json"),
      JSON.stringify(receipt),
    );
  }
  await home(page);
  const tile = page.getByRole("button", { name: /1 thẻ đến hạn ôn/ });
  await expect(tile).toBeVisible();
  await page.screenshot({ path: "test-results/due.png", fullPage: true });
  await tile.click();
  await page.getByRole("button", { name: "Ôn 1 thẻ đến hạn" }).click();
  await page.getByRole("button", { name: "Lật thẻ" }).click();
  await page.getByRole("button", { name: "Nhớ" }).click();
  await expect(page.getByText("Nhớ 2 ngày ôn liên tiếp, cách 3 ngày")).toBeVisible();
  await page.getByRole("button", { name: "Hôm nay" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  await expect(tile).toHaveCount(0);
  await page.getByRole("button", { name: "Tiến độ" }).click();
  await page.getByRole("button", { name: "Lịch sử" }).click();
  await page.locator("summary").first().click();
  await expect(page.locator("summary").first()).toContainText("Nhớ");
  await expect(page.locator("details").first()).not.toContainText("Đáp án");
});

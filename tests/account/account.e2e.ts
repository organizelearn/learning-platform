import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { _electron, test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { MANY } from "./lessons";
import { nav, openSettings, practise } from "../fixtures";
import { OTHER, OWNER, PASSWORD } from "./people";

const CODE = "ma-mo-may-nay";
async function signIn(page: Page, email = OWNER.email, password = PASSWORD) {
  await page.goto("/dang-nhap");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/mật khẩu/i).fill(password);
  await page.locator("button[type=submit]").click();
}
const ready = (page: Page) =>
  expect(page.getByText("Study Hub · Kho cá nhân")).toBeVisible();
const read = async (page: Page) => (await page.request.get("/api/study")).json();

test("TC-02 · Không phiên hoặc sai chủ thì không đọc, ghi được gì", async ({
  page,
  request,
  baseURL,
}) => {
  const headers = { Origin: baseURL! };
  const paths = ["", "/reading", "/knowledge", "?topic=topic-queue", "?review=1", "?plan", "?notebook=1", "?copy=1", "?sheet=topic-queue", "?decks", "?deck=x"];
  const moves = ["", "?file=x", "?check=x"];
  const denied = async (r: typeof request) => {
    for (const p of paths) {
      const res = await r.get("/api/study" + p);
      expect(res.status(), p).toBe(401);
      expect(res.headers()["cache-control"]).toContain("no-store");
    }
    for (const p of moves) expect((await r.get("/api/library-move" + p)).status(), p).toBe(401);
    for (const p of ["/api/library-move", "/api/study/reading", "/api/study", "/api/study?plan", "/api/study?exam", "/api/study?my", "/api/study?draft=1", "/api/study?suggest", "/api/upload/presign"])
      expect((await r.post(p, { headers, data: {} })).status(), p).toBe(401);
  };
  await denied(request);
  await signIn(page, OTHER.email);
  await expect(page.getByText(/không được cấp quyền/)).toBeVisible();
  await denied(page.request);
  await page.goto("/hoc");
  await expect(page).toHaveURL(/dang-nhap/);
});

test("TC-02 · Thu hồi phiên từ máy khác, đăng xuất rồi Back không thấy bài", async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page);
  await ready(page);
  const cookie = (await page.context().cookies()).find((c) => /session_token/.test(c.name))!;
  expect(cookie.httpOnly && cookie.secure).toBe(true);
  // Until this machine is trusted, the session ends with the browser.
  expect(cookie.expires).toBe(-1);
  const other = await (await browser.newContext({ baseURL })).newPage();
  await signIn(other);
  await ready(other);
  const imagePath = "/api/study/image";
  const uploaded = await page.request.post(imagePath, {
    headers: { Origin: baseURL! },
    multipart: { file: { name: "photo.png", mimeType: "image/png", buffer: readFileSync("public/study-192.png") } },
  });
  expect(uploaded.status()).toBe(201);
  const { url } = await uploaded.json();
  const photo = await other.request.get(url);
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/webp");
  expect(photo.headers()["cache-control"]).toContain("no-store");
  const bad = await page.request.post(imagePath, {
    headers: { Origin: baseURL! },
    multipart: { file: { name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("invalid") } },
  });
  expect(bad.status()).toBe(400);
  await openSettings(page, "Thiết bị & Dữ liệu");
  await expect(page.getByText("Máy này", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Thu hồi" }).first().click();
  await expect.poll(async () => (await other.request.get("/api/study")).status()).toBe(401);
  expect((await other.request.get(url)).status()).toBe(401);
  await other.context().close();
  expect((await page.request.get("/api/study")).status()).toBe(200);
  // A sitting left half way belongs to this session only.
  const kept = () => page.evaluate(() => sessionStorage.getItem("studyhub:sitting"));
  await nav(page, "Hôm nay");
  await page.getByRole("button", { name: "Bắt đầu phiên hôm nay" }).click();
  await expect(page).toHaveURL(/#today\/session$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Hôm nay", exact: true })).toBeVisible();
  expect(await kept()).not.toBeNull();
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  const ask = page.getByRole("dialog", { name: /^Đăng xuất khỏi Study Hub/ });
  await expect(ask.getByRole("button", { name: "Ở lại" })).toBeFocused();
  await ask.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/dang-nhap/);
  expect(await kept()).toBeNull();
  await page.goBack();
  await expect(page).toHaveURL(/dang-nhap/);
  await expect(page.locator(".sh-list")).toHaveCount(0);
  expect((await page.request.get("/api/study")).status()).toBe(401);
});

test("TC-12 · Bản build thật: học khi mất mạng, gửi lại một lần, phiên bị thu hồi thì khóa", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await signIn(page);
  await ready(page);
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Mã mở mới").fill(CODE);
  await page.getByLabel("Nhập lại mã mở").fill(CODE);
  await page.getByLabel("Mật khẩu đăng nhập").fill("sai-mat-khau-nay");
  await page.getByRole("button", { name: "Tin cậy máy này" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Mật khẩu không đúng" })).toBeVisible();
  await page.getByLabel("Mật khẩu đăng nhập").fill(PASSWORD);
  await page.getByRole("button", { name: "Tin cậy máy này" }).click();
  await expect(page.getByText("Máy tin cậy")).toBeVisible();
  const cookie = (await context.cookies()).find((c) => /session_token/.test(c.name))!;
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 86400 * 20);

  const { items } = await read(page);
  const [a, b] = items
    .filter((i: { track: string }) => i.track === "TOEIC")
    .map((i: { id: string }) => i.id);
  const goal = randomUUID();
  const step = (topicId: string) => ({ topicId, goalIds: [goal], minutes: 30, locked: false });
  const save = (baseVersion: number, steps: unknown[]) =>
    page.request.post("/api/study?plan", {
      headers: { Origin: baseURL! },
      data: {
        op: "save",
        id: randomUUID(),
        baseVersion,
        unlocked: [],
        plan: {
          goals: [{ id: goal, name: "TOEIC", type: "language", priority: 3 }],
          steps,
          budget: Array(7).fill(90),
        },
      },
    });
  expect((await save(0, [step(a)])).status()).toBe(200);
  await page.reload();
  const unlock = async (code = CODE) => {
    await page.getByLabel("Mã mở của máy này").fill(code);
    await page.getByRole("button", { name: "Mở khóa" }).click();
  };
  await unlock();
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Phần muốn tải").selectOption("plan");
  await page.getByRole("button", { name: "Tải về máy" }).click();
  await expect(page.getByText("Đã sẵn sàng dùng khi mất mạng, 1 bài.")).toBeVisible();

  await context.setOffline(true);
  await page.goto("/hoc");
  await expect(page.getByRole("heading", { name: "Gói học đang khóa" })).toBeVisible();
  await unlock("sai-ma-mo");
  await expect(page.getByRole("alert").filter({ hasText: "Mã mở không đúng" })).toBeVisible();
  await unlock();
  await expect(page.getByText(/Đang mất mạng/)).toBeVisible();
  await page.getByRole("button", { name: /^Chỉ mở bài/ }).click();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  await page.locator(".sh-option").first().click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText("Đã lưu trên máy, chờ gửi")).toBeVisible();
  await expect(page.getByText("2 lượt chờ gửi.")).toBeVisible();
  await page.getByRole("button", { name: "Lộ trình", exact: true }).click();
  await page.getByText("Phút học mỗi ngày").click();
  await page.getByLabel("Thứ hai").fill("45");
  await page.screenshot({ path: "test-results/offline.png", fullPage: true });

  // Meanwhile the other machine saves version 2.
  const api = await browser.newContext({ baseURL, storageState: await context.storageState() });
  const cloud = await api.request.post("/api/study?plan", {
    headers: { Origin: baseURL! },
    data: {
      op: "save", id: randomUUID(), baseVersion: 1, unlocked: [],
      plan: {
        goals: [{ id: goal, name: "TOEIC", type: "language", priority: 3 }],
        steps: [step(a), step(b)], budget: Array(7).fill(90),
      },
    },
  });
  expect(cloud.status()).toBe(200);

  // Closed while offline, opened when back online. The first response is lost.
  await page.goto("/hoc");
  let lost = 0;
  await context.route("**/api/study", async (route) => {
    if (route.request().method() !== "POST" || lost++) return route.continue();
    await route.fetch();
    await route.abort("connectionreset");
  });
  await context.setOffline(false);
  await unlock();
  await expect.poll(async () => (await read(page)).events.length, { timeout: 20000 }).toBe(2);
  await expect(page.getByText(/lượt chờ gửi/)).toHaveCount(0);
  // One answer was sent twice and still recorded once.
  expect(lost).toBe(3);
  const { events } = await read(page);
  expect(events.map((e: { kind: string }) => e.kind).sort()).toEqual(["complete", "quiz"]);
  const attempt = events.find((e: { kind: string }) => e.kind === "quiz");
  expect(typeof attempt.correct).toBe("boolean");
  expect(attempt.receivedAt > attempt.at).toBe(true);

  // Both plans are still there. Merging creates version 3.
  await page.getByRole("button", { name: "Lộ trình", exact: true }).click();
  await expect(page.getByText(/đã có bản 2 từ nơi khác/)).toBeVisible();
  await expect(page.getByText("Chỉ bản 2 sửa")).toBeVisible();
  await page.screenshot({ path: "test-results/merge.png", fullPage: true });
  expect((await read(page)).plan.version).toBe(2);
  await page.getByRole("button", { name: "Ghép mục đã chọn" }).click();
  await page.getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect.poll(async () => (await read(page)).plan.version).toBe(3);
  const { plan: merged } = (await read(page)).plan;
  expect(merged.budget[0]).toBe(45);
  expect(merged.steps).toHaveLength(2);

  // Revoked elsewhere while an answer waits: locked, not sent, still there after signing in.
  await context.setOffline(true);
  await nav(page, "Bài học");
  await page.locator(".sh-row").filter({ hasText: "Đã học" }).first().click();
  await page.locator(".sh-option").first().click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText("1 lượt chờ gửi.")).toBeVisible();
  const second = await (await browser.newContext({ baseURL })).newPage();
  await signIn(second);
  await ready(second);
  await openSettings(second, "Thiết bị & Dữ liệu");
  await second.getByRole("button", { name: "Thu hồi" }).first().click();
  await expect(second.getByRole("button", { name: "Thu hồi" })).toHaveCount(0);
  await context.setOffline(false);
  await expect(page).toHaveURL(/dang-nhap/);
  expect((await read(second)).events).toHaveLength(2);
  await second.context().close();
  // The first read is slow, so the code is typed before the page knows whose session this is.
  let slow = true;
  await context.route("**/api/study", async (route) => {
    if (route.request().method() !== "GET" || !slow) return route.fallback();
    slow = false;
    await new Promise((r) => setTimeout(r, 3000));
    await route.fallback();
  });
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Gói học đang khóa" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cài đặt, 1 lượt chưa gửi" })).toBeVisible();
  await unlock();
  await expect.poll(async () => (await read(page)).events.length).toBe(3);
  await api.close();
});

test("TC-04, TC-23 · Khóa ghi trên máy chủ thật: từ chối, giữ dữ liệu, chỉ mở khi chủ bấm", async ({ page, baseURL }) => {
  await signIn(page);
  await ready(page);
  const post = (path: string, data: object) =>
    page.request.post("/api/study" + path, { headers: { Origin: baseURL! }, data });
  const word = (term: string) => ({
    op: "words",
    id: randomUUID(),
    rows: [{ key: randomUUID(), value: { lang: "en", term, meaning: "nghĩa của " + term } }],
  });
  expect((await post("?my", word("bank"))).status()).toBe(200);
  await openSettings(page, "Thiết bị & Dữ liệu");
  await expect(page.getByText(/trên 512 MB/)).toBeVisible();
  await page.getByRole("button", { name: "Khóa ghi" }).first().click();
  await expect(page.getByText(/Đang khóa ghi/)).toBeVisible();
  const refused = word("river");
  expect((await post("?my", refused)).status()).toBe(423);
  // Reading and taking a copy still work.
  const copy = await (await page.request.get("/api/study?copy=1")).json();
  expect(copy.manifest.demo).toBe(false);
  expect(JSON.stringify(copy)).not.toContain(OWNER.email);
  expect((await read(page)).words).toHaveLength(1);
  await page.screenshot({ path: "test-results/usage.png", fullPage: true });
  await page.getByRole("button", { name: "Đo lại và mở" }).click();
  await expect(page.getByText(/Đang khóa ghi/)).toHaveCount(0);
  expect((await post("?my", refused)).status()).toBe(200);
  expect((await read(page)).words).toHaveLength(2);
});

test("TC-21 · Xếp câu Anh–Trung, tiếp tục, luyện lỗi và gửi lượt offline", async ({ page, context }) => {
  await signIn(page);
  await ready(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true }).first();
  const bank = page.getByRole("group", { name: "Từ cho sẵn" });
  const pick = (word: string) =>
    bank.getByRole("button", { name: word, exact: true, disabled: false }).first().click();
  const learn = async (query: string) => {
    await nav(page, "Bài học");
    await page.getByRole("searchbox").fill(query);
    await page.locator(".sh-list .sh-row").first().click();
    await button("Xác nhận đã học").click();
    await button("Xếp câu").click();
    await expect(bank).toBeVisible();
    await button("Mở rộng").click();
    await expect(page.locator(".sh-reading")).toHaveCount(0);
    await expect(bank).toBeVisible();
  };
  await learn("family life");
  await expect(button("Kiểm tra câu")).toBeDisabled();
  await pick("meals");
  await button("Bỏ meals").click();
  await button("Gợi ý").click();
  await expect(button("Bỏ Shared")).toBeVisible();
  for (const word of "meals are part of our family life".split(" ")) await pick(word);
  await button("Kiểm tra câu").click();
  await expect(page.getByText("Đúng thứ tự")).toBeVisible();
  await page.reload();
  await ready(page);
  // The address keeps the place, so a reload comes back to the same exercise.
  await expect(page.getByText("Academic · Câu 1")).toBeVisible();
  await page.screenshot({ path: "test-results/order.png" });
  await page.setViewportSize({ width: 360, height: 790 });
  // The navigation waits outside the exercise.
  await button("Về bài học").click();
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Mã mở mới").fill(CODE);
  await page.getByLabel("Nhập lại mã mở").fill(CODE);
  await page.getByLabel("Mật khẩu đăng nhập").fill(PASSWORD);
  await button("Tin cậy máy này").click();
  await page.getByLabel("Phần muốn tải").selectOption("HSK 1");
  await button("Tải về máy").click();
  await expect(page.getByText(/Đã sẵn sàng dùng khi mất mạng/)).toBeVisible();
  await learn("ni hao");
  await page.screenshot({ path: "test-results/order-mobile.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await context.setOffline(true);
  await pick("好");
  await pick("你");
  await button("Kiểm tra câu").click();
  await expect(page.getByText(/Kết quả tạm tính/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/Kết quả tạm tính/)).toHaveCount(0);
  await expect(page.getByText("Khớp 0% vị trí")).toBeVisible();
  await button("Làm lại câu này").click();
  await pick("你");
  await pick("好");
  await button("Kiểm tra câu").click();
  await expect(page.getByText("Đúng thứ tự")).toBeVisible();
  const { events } = await read(page);
  const rows = events.filter((e: { passage?: { task: string } }) => e.passage?.task === "order");
  expect(rows).toHaveLength(3);
  expect(rows.map((e: { accuracy: number }) => e.accuracy)).toEqual([100, 0, 100]);
  expect(rows[2].passage.hinted).toBe(true);
  await button("Về bài học").click();
  await nav(page, "Tiến độ");
  await button("Lịch sử").click();
  await expect(page.locator("summary").first()).toContainText("Xếp câu");
});

test("Nhiều thẻ, nhiều câu · Chọn câu cuối, ôn từng thẻ riêng, gõ và học khi mất mạng", async ({ page, context, baseURL }) => {
  await signIn(page);
  await ready(page);
  const mine = async () => (await read(page)).events.filter((e: { topicId: string }) => e.topicId === MANY.id);
  const lesson = async () => {
    await nav(page, "Bài học");
    await page.getByRole("searchbox").fill("nhieu the");
    await page.locator(".sh-list .sh-row").filter({ hasText: MANY.title }).click();
  };
  await lesson();
  await page.getByRole("button", { name: "Xác nhận đã học" }).click();
  const steps = page.getByRole("group", { name: "Chọn câu" });
  await expect(steps.getByRole("button")).toHaveCount(3);
  await steps.getByRole("button", { name: "Câu 3" }).click();
  await expect(page.getByText("Câu hỏi thử c?")).toBeVisible();
  await page.getByRole("button", { name: "Đáp án c" }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText(/Chính xác!/)).toBeVisible();
  await expect(steps.getByRole("button", { name: "Câu 3, đúng" })).toBeVisible();
  await steps.getByRole("button", { name: "Câu 1" }).click();
  await page.getByRole("button", { name: "Đáp án b" }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(steps.getByRole("button", { name: "Câu 1, chưa đúng" })).toBeVisible();
  await page.getByRole("button", { name: "Câu tiếp theo" }).click();
  await expect(page.getByText("Câu hỏi thử b?")).toBeVisible();
  await page.getByRole("button", { name: "Luyện gõ", exact: true }).click();
  await page.getByRole("group", { name: "Chọn thẻ" }).getByRole("button", { name: "Thẻ 2" }).click();
  await expect(page.getByRole("heading", { name: "nghĩa của LIFO" })).toBeVisible();
  await page.screenshot({ path: "test-results/many.png", fullPage: true });
  expect((await mine()).map((e: { questionId?: string; correct?: boolean }) => [e.questionId, e.correct])).toEqual([
    ["quiz-thu-a", false], ["quiz-thu-c", true], [undefined, undefined],
  ]);

  // Two cards of one lesson, answered differently through the same API the review page uses.
  const { digest } = await read(page);
  const recall = (cardId: string, response: string) =>
    page.request.post("/api/study", { headers: { Origin: baseURL! }, data: { id: randomUUID(), topicId: MANY.id, digest, kind: "recall", cardId, response } });
  expect((await recall("vocab-thu-khong", "remember")).status()).toBe(409);
  const deck = await (await page.request.get("/api/study?review=1")).json();
  expect(deck.cards.filter((c: { topicId: string }) => c.topicId === MANY.id).map((c: { card: { id: string } }) => c.card.id)).toEqual(["vocab-thu-fifo", "vocab-thu-lifo"]);

  // The pack holds every card and question, and the answer names the one that was open.
  await page.reload();
  await openSettings(page, "Thiết bị & Dữ liệu");
  await page.getByLabel("Mã mở mới").fill(CODE);
  await page.getByLabel("Nhập lại mã mở").fill(CODE);
  await page.getByLabel("Mật khẩu đăng nhập").fill(PASSWORD);
  await page.getByRole("button", { name: "Tin cậy máy này" }).click();
  await page.getByLabel("Phần muốn tải").selectOption("FIFO Demo");
  await page.getByRole("button", { name: "Tải về máy" }).click();
  await expect(page.getByText(/Đã sẵn sàng dùng khi mất mạng/)).toBeVisible();
  await context.setOffline(true);
  await lesson();
  await page.getByRole("group", { name: "Chọn câu" }).getByRole("button", { name: /Câu 2/ }).click();
  await page.getByRole("button", { name: "Đáp án b" }).click();
  await page.getByRole("button", { name: "Nộp đáp án" }).click();
  await expect(page.getByText("Đã lưu trên máy, chờ gửi")).toBeVisible();
  await practise(page, "Ôn thẻ");
  await page.getByRole("button", { name: /^Ôn \d+ thẻ mới/ }).click();
  // Cards from the other tests may stand between these two.
  const terms = new Set<string>();
  while (!(terms.has("FIFO") && terms.has("LIFO"))) {
    const term = await page.locator(".sh-card h2").innerText();
    terms.add(term);
    await page.getByRole("button", { name: "Lật thẻ" }).click();
    await page.keyboard.press(term === "LIFO" ? "1" : "2");
    await page.getByRole("button", { name: /Thẻ tiếp theo|Xem kết quả/ }).click();
  }
  await context.setOffline(false);
  await expect.poll(async () => (await mine()).length, { timeout: 20000 }).toBe(6);
  const sent = await mine();
  expect(sent.find((e: { questionId?: string }) => e.questionId === "quiz-thu-b")).toMatchObject({ correct: true, answer: "Đáp án b" });
  const recalls = sent.filter((e: { kind: string }) => e.kind === "recall");
  expect(recalls.map((e: { cardId: string }) => e.cardId).sort()).toEqual(["vocab-thu-fifo", "vocab-thu-lifo"]);
  expect(recalls.map((e: { response: string }) => e.response).sort()).toEqual(["forget", "remember"]);
});

test("Thư viện · Thêm ghi chú, gắn thẻ, bộ sưu tập, lưu canvas và khôi phục tệp", async ({ page, request }) => {
  await page.goto("/gioi-thieu");
  await expect(page.getByRole("heading", { name: /Hôm nay bạn/ })).toBeVisible();
  await page.screenshot({ path: "test-results/website.png", fullPage: true });
  await signIn(page);
  await ready(page);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  const navigate = async (name: string) => {
    await link(name).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  };
  const dialog = page.getByRole("dialog");
  const add = async (text: string) => {
    await btn("Thêm mục").click();
    await dialog.getByLabel("Nội dung").fill(text);
    await btn("Lưu vào thư viện").click();
    await expect(dialog).toHaveCount(0);
  };
  // Nothing in the older library: the front page is the lessons, and adding is still possible.
  await page.goto("/");
  await expect(page).toHaveURL(/\/hoc$/);
  await ready(page);
  await expect(link("Tài liệu máy chủ")).toHaveCount(0);
  await page.goto("/tai-lieu");
  await navigate("Bộ sưu tập");
  await add("Kỹ năng");
  await expect(btn("Kỹ năng · 0")).toBeVisible();
  await navigate("Ghi chú");
  await add("Bài đọc mới\nHọc cách ghi chú");
  // Now there is something on the server, so the lessons link to it.
  await page.goto("/hoc");
  await expect(link("Tài liệu máy chủ")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hôm nay", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Bài đọc mới/ }).click();
  await expect(dialog.getByText(/Học cách ghi chú/)).toBeVisible();
  await dialog.getByLabel("Kỹ năng").click();
  await expect(dialog.getByLabel("Kỹ năng")).toBeChecked();
  await dialog.getByLabel("Tên thẻ").fill("Ngữ pháp");
  await btn("Gắn thẻ").click();
  await expect(btn("Ngữ pháp ×")).toBeVisible();
  await btn("Sửa ghi chú").click();
  await dialog.getByLabel("Nội dung ghi chú").fill("Một ví dụ mới");
  await btn("Lưu ghi chú").click();
  // Saving a note leaves the item open, with the note in it and an empty field for the next one.
  await expect(dialog.locator("p", { hasText: "Một ví dụ mới" })).toBeVisible();
  await expect(dialog.getByLabel("Nội dung ghi chú")).toHaveValue("");
  await expect(btn("Thêm ghi chú")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await navigate("Bộ sưu tập");
  await btn("Kỹ năng · 1").click();
  await page.getByLabel("Tìm trong thư viện").fill("ngu phap");
  await page.getByRole("button", { name: /^Bài đọc mới/ }).click();
  await expect(dialog.getByText("Một ví dụ mới")).toBeVisible();
  await page.keyboard.press("Escape");
  await navigate("Canvas");
  await add("Sơ đồ ôn thi");
  await page.getByRole("button", { name: /^Sơ đồ ôn thi/ }).click();
  await dialog.getByLabel("Ý tưởng").fill("Từ vựng");
  await btn("Thêm nút").click();
  await btn("Lưu canvas").click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /^Sơ đồ ôn thi/ }).click();
  await expect(dialog.getByText("Từ vựng")).toBeVisible();
  await page.keyboard.press("Escape");
  await navigate("Tài liệu");
  await btn("Thêm mục").click();
  await btn("Tệp").click();
  const buffer = Buffer.from("Study Hub test file\n".repeat(20000));
  await dialog.locator("input[type=file]").setInputFiles({ name: "Lesson.txt", mimeType: "text/plain", buffer });
  await btn("Lưu vào thư viện").click();
  await expect(dialog).toHaveCount(0);
  // Saving files goes on to the front page. A click before that opens a dialog on the page that is left.
  await page.waitForURL("/");
  const lesson = page.getByRole("button", { name: /^Lesson/ });
  await lesson.click();
  const source = (await link("Mở tệp").getAttribute("href"))!;
  expect((await request.get(source)).status()).toBe(401);
  const file = await page.request.get(source);
  expect(file.status()).toBe(200);
  expect((await file.body()).equals(buffer)).toBe(true);
  const range = await page.request.get(source, { headers: { Range: "bytes=1-3" } });
  expect(range.status()).toBe(206);
  expect(await range.text()).toBe("tud");
  await dialog.getByLabel("Trang hiện tại").fill("12");
  await dialog.getByLabel("Tổng số trang").fill("48");
  await btn("Lưu thông tin").click();
  await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Trang hiện tại")).toHaveValue("12");
  await page.keyboard.press("Escape");
  await expect(lesson).toContainText("25%");
  await page.screenshot({ path: "test-results/library.png", fullPage: true });
  await navigate("Tài liệu");
  await btn("Chuyển vào thùng rác").click();
  await expect(lesson).toHaveCount(0);
  expect((await page.request.get(source)).status()).toBe(404);
  await navigate("Thùng rác");
  await btn("Khôi phục").click();
  await expect(btn("Khôi phục")).toHaveCount(0);
  expect((await page.request.get(source)).status()).toBe(200);
  await navigate("Tài liệu");
  await page.setViewportSize({ width: 360, height: 790 });
  await expect(lesson).toContainText("25%");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await btn("Chuyển vào thùng rác").click();
  await expect(lesson).toHaveCount(0);
  await page.goto("/thung-rac");
  await btn("Xóa hẳn").click();
  await expect(dialog.getByRole("button", { name: "Giữ lại" })).toBeFocused();
  await dialog.getByRole("button", { name: "Xóa hẳn" }).click();
  await expect(btn("Xóa hẳn")).toHaveCount(0);
});

// Three empty pages. Enough for the reader to count and turn them.
const pdf = (pages = 3) => {
  const kids = Array.from({ length: pages }, (_, i) => `${i + 3} 0 R`).join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`,
    ...Array.from({ length: pages }, () => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] >>"),
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((text, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${text}\nendobj\n`;
    return String(at).padStart(10, "0") + " 00000 n \n";
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}`;
  return Buffer.from(body + `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
};

test("Thư viện · Trang chi tiết PDF, sách, canvas, bộ sưu tập, chỉ chủ mở và ghi được", async ({ page, browser, baseURL }) => {
  await signIn(page);
  await ready(page);
  const outside: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && /^https?:/.test(r.url())) outside.push(r.url()); });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const status = (name: string | RegExp) => expect(page.getByRole("status").filter({ hasText: name })).toBeVisible();
  const add = async (path: string, title: string) => {
    await page.goto(path);
    await btn("Thêm mục").click();
    await dialog.getByLabel("Nội dung").fill(title);
    await btn("Lưu vào thư viện").click();
    await expect(dialog).toHaveCount(0);
  };
  const open = async (path: string, title: string) => {
    await page.goto(path);
    await page.getByRole("link", { name: "Mở trang riêng " + title }).click();
    await expect(page).toHaveURL(/[0-9a-f-]{36}$/);
    return new URL(page.url()).pathname;
  };

  await add("/bo-suu-tap", "Bộ chi tiết");
  await page.goto("/tai-lieu");
  await btn("Thêm mục").click();
  await btn("Tệp").click();
  await dialog.locator("input[type=file]").setInputFiles({ name: "Đề luyện.pdf", mimeType: "application/pdf", buffer: pdf() });
  await btn("Lưu vào thư viện").click();
  await expect(dialog).toHaveCount(0);
  const doc = await open("/tai-lieu", "Đề luyện");
  await expect(page.getByText("/ 3", { exact: true })).toBeVisible();
  await expect(page.locator(".react-pdf__Page canvas")).toBeVisible();
  await btn("Trang sau").click();
  await expect(page.getByLabel("Số trang")).toHaveValue("2");
  await expect(page.getByText("67%")).toBeVisible();
  await page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
  await page.getByLabel("Bộ chi tiết").click();
  await expect(page.getByLabel("Bộ chi tiết")).toBeChecked();
  await page.getByLabel("Nội dung ghi chú").fill("Câu 2 khó");
  await btn("Thêm ghi chú").click();
  await expect(page.locator("article", { hasText: "Câu 2 khó" })).toBeVisible();
  await btn("Xóa ghi chú").click();
  await expect(page.locator("article", { hasText: "Câu 2 khó" })).toHaveCount(0);
  await btn("Hoàn tác").click();
  await expect(page.locator("article", { hasText: "Câu 2 khó" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Số trang")).toHaveValue("2");
  await page.screenshot({ path: "test-results/document.png", fullPage: true });

  await add("/canvas", "Bản đồ từ");
  const canvas = await open("/canvas", "Bản đồ từ");
  await btn("Thêm ghi chú dán").click();
  await dialog.getByLabel("Chữ hiển thị").fill("Gia đình");
  let action: { headers: Record<string, string>; body: string } | undefined;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.postData()?.includes('"diagram"'))
      action = { headers: r.headers(), body: r.postData()! };
  });
  await btn("Xong").click();
  await status("Đã lưu");
  await btn("Màu hồng").click();
  await status("Chưa lưu");
  await status("Đã lưu");
  await page.reload();
  await expect(page.locator(".react-flow__node-stickyNode")).toContainText("Gia đình");
  // Another tab saves first: this one must not overwrite it, and must say so.
  const tab = await page.context().newPage();
  await tab.goto(canvas);
  await tab.getByRole("button", { name: "Thêm văn bản" }).click();
  await tab.getByLabel("Chữ hiển thị").fill("Từ tab khác");
  await tab.getByRole("button", { name: "Xong", exact: true }).click();
  await expect(tab.getByRole("status").filter({ hasText: "Đã lưu" })).toBeVisible();
  await tab.close();
  await btn("Thêm ý chính").click();
  await dialog.getByLabel("Chữ hiển thị").fill("Bản cũ");
  await btn("Xong").click();
  await expect(page.getByRole("alert").filter({ hasText: "đã đổi ở nơi khác" })).toBeVisible();
  page.once("dialog", (prompt) => void prompt.accept());
  await btn("Tải lại canvas").click();
  await expect(page.locator(".react-flow__node")).toHaveCount(2);
  await expect(page.getByText("Từ tab khác")).toBeVisible();
  await page.screenshot({ path: "test-results/canvas.png" });
  // The small dialog keeps the kinds made by the full editor.
  await page.goto("/canvas");
  await page.getByRole("button", { name: /^Bản đồ từ/ }).click();
  await btn("Lưu canvas").click();
  await expect(dialog).toHaveCount(0);
  await page.goto(canvas);
  await expect(page.locator(".react-flow__node-stickyNode")).toHaveCount(1);

  await page.goto("/bo-suu-tap");
  await btn("Bộ chi tiết · 1").click();
  await page.getByRole("link", { name: "Mở bộ Bộ chi tiết" }).click();
  await expect(page).toHaveURL(/bo-suu-tap\/[0-9a-f-]{36}$/);
  const collection = new URL(page.url()).pathname;
  await page.getByRole("link", { name: /Đề luyện/ }).click();
  await expect(page).toHaveURL(new RegExp(doc + "$"));

  // Everything still fits a phone.
  await page.setViewportSize({ width: 360, height: 790 });
  for (const path of [doc, canvas, collection, "/", "/tai-lieu"]) {
    await page.goto(path);
    await expect(page.locator("main").getByText(/Đề luyện|Bản đồ từ|Bộ chi tiết/).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
  await page.getByLabel("Xem dạng lưới").click();
  await expect(page.locator("main").getByRole("link", { name: /Đề luyện/ })).toBeVisible();
  await page.screenshot({ path: "test-results/library-mobile.png", fullPage: true });
  await page.getByLabel("Xem dạng danh sách").click();
  await page.goto(canvas);
  await expect(page.locator(".react-flow__node")).toHaveCount(2);
  await page.screenshot({ path: "test-results/canvas-mobile.png" });

  // Wrong kind, unknown and malformed ids are plain 404s.
  const id = doc.split("/").pop();
  for (const path of ["/sach/" + id, "/tai-lieu/" + randomUUID(), "/video/khong-co", "/bo-suu-tap/" + id])
    expect((await page.request.get(path)).status(), path).toBe(404);

  // No session or another account: no page, and a captured Server Action changes nothing.
  expect(action?.headers["next-action"]).toBeTruthy();
  const guest = await browser.newContext({ baseURL });
  const other = await browser.newContext({ baseURL });
  await signIn(await other.newPage(), OTHER.email);
  await expect(other.pages()[0].getByText(/không được cấp quyền/)).toBeVisible();
  for (const who of [guest, other]) {
    for (const path of [doc, canvas, collection, "/sach/" + id, "/video/" + id]) {
      const res = await who.request.get(path);
      expect(res.url(), path).toContain("/dang-nhap");
      expect(await res.text(), path).not.toContain("Đề luyện");
    }
    const headers = Object.fromEntries(["next-action", "content-type", "accept", "next-router-state-tree"]
      .filter((h) => action!.headers[h]).map((h) => [h, action!.headers[h]]));
    const res = await who.request.post(canvas, {
      headers: { ...headers, Origin: baseURL! }, data: action!.body, maxRedirects: 0,
    });
    expect(res.headers()["x-action-redirect"] ?? res.headers().location).toContain("/dang-nhap");
    await who.close();
  }
  await page.reload();
  await expect(page.locator(".react-flow__node")).toHaveCount(2);

  // Deleted items have no page. Clearing the trash asks twice.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(doc);
  await btn("Chuyển vào thùng rác").click();
  await expect(page).toHaveURL(/tai-lieu$/);
  expect((await page.request.get(doc)).status()).toBe(404);
  await page.goto("/thung-rac");
  await btn("Dọn thùng rác").click();
  await expect(btn("Xóa hẳn tất cả")).toHaveCount(0);
  await btn("Tôi đã hiểu, tiếp tục").click();
  await expect(btn("Xóa hẳn tất cả")).toBeDisabled();
  await dialog.getByLabel(/^Gõ số/).fill("1");
  await btn("Xóa hẳn tất cả").click();
  await expect(page.getByText("Thùng rác trống", { exact: true })).toBeVisible();
  expect(outside).toEqual([]);
});

test("Windows và điện thoại · Tệp trên máy thành bộ bài, học khi mất mạng rồi sửa lên v2 vẫn chấm theo v1", async ({ browser, baseURL }, info) => {
  test.skip(!process.env.STUDY_PACKAGED, "Chạy với đường dẫn tới bản desktop đã đóng gói.");
  test.setTimeout(120_000);
  const profile = mkdtempSync(path.join(tmpdir(), "study-")), root = info.outputPath("Thư viện riêng");
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(root, "tệp riêng.md"), "# Kho\n\nFIFO — nhập trước, xuất trước\n\nLIFO — nhập sau, xuất trước\n");
  // Before the first start: the app never asks another server on this machine.
  writeFileSync(path.join(profile, "helper.json"), JSON.stringify({ address: baseURL }));
  const desktop = await _electron.launch({
    executablePath: path.resolve(process.env.STUDY_PACKAGED!),
    env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: profile },
  });
  // A session of its own with the size of a phone.
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  try {
    const launch = await desktop.firstWindow();
    let popup = desktop.waitForEvent("window");
    await launch.getByRole("button", { name: "Vào học" }).click();
    const study = await popup;
    await study.getByLabel(/email/i).fill(OWNER.email);
    await study.getByLabel(/mật khẩu/i).fill(PASSWORD);
    await study.locator("button[type=submit]").click();
    await ready(study);
    await desktop.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [folder] })) as never;
    }, root);
    popup = desktop.waitForEvent("window");
    void launch.evaluate(() => (window as unknown as { helper: { study: (s: string) => unknown } }).helper.study("library"));
    const win = await popup;
    await win.getByRole("button", { name: "Chọn thư mục" }).click();
    await win.getByRole("main").getByRole("button", { name: /tệp riêng/ }).click();
    await expect(win.getByText("FIFO — nhập trước, xuất trước")).toBeVisible();
    await win.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article")!));
    await win.getByRole("button", { name: "Tạo bộ bài" }).click();
    await win.getByLabel("Tên bộ bài").fill("Bộ từ Windows");
    await win.getByRole("button", { name: "Trắc nghiệm từ thẻ" }).click();
    // The real route, with a service that is only a stand-in.
    await win.getByRole("button", { name: "Gợi ý bằng AI" }).click();
    const shown = await win.getByLabel("Nội dung sẽ gửi").inputValue();
    await win.getByRole("button", { name: "Gửi đoạn này" }).click();
    await win.getByRole("button", { name: "Thêm 2 mục vào bản nháp" }).click();
    const asked: string[] = await (await phone.request.get("http://127.0.0.1:3162")).json();
    expect(asked.length).toBe(1);
    expect(JSON.parse(asked[0]).messages).toEqual([{ role: "user", content: shown }]);
    expect(asked[0]).not.toMatch(/tệp riêng|Thư viện riêng|Bộ từ Windows|[A-Z]:\\\\|owner|@/);
    await win.getByRole("button", { name: "Duyệt bộ bài" }).click();
    await expect(win.getByText("Đã đồng bộ", { exact: true })).toBeVisible();

    await signIn(phone);
    await ready(phone);
    const lesson = async () => {
      await nav(phone, "Bài học");
      await phone.getByRole("searchbox").fill("bo tu windows");
      await phone.locator(".sh-list .sh-row").filter({ hasText: "Bộ từ Windows" }).click();
    };
    const deck = async () => (await read(phone)).items.filter((i: { title: string }) => i.title === "Bộ từ Windows");
    const [item] = await deck();
    expect(item).toMatchObject({ deckVersion: 1, questionCount: 3, fills: 1 });
    const mine = async () => (await read(phone)).events.filter((e: { topicId: string }) => e.topicId === item.id);
    await openSettings(phone, "Thiết bị & Dữ liệu");
    await phone.getByLabel("Mã mở mới").fill(CODE);
    await phone.getByLabel("Nhập lại mã mở").fill(CODE);
    await phone.getByLabel("Mật khẩu đăng nhập").fill(PASSWORD);
    await phone.getByRole("button", { name: "Tin cậy máy này" }).click();
    await phone.getByLabel("Phần muốn tải").selectOption("Kiến thức Bộ của tôi");
    await phone.getByRole("button", { name: "Tải về máy" }).click();
    await expect(phone.getByText(/Đã sẵn sàng dùng khi mất mạng/)).toBeVisible();
    await context.setOffline(true);
    await lesson();
    await phone.getByRole("button", { name: "Xác nhận đã học" }).click();
    await phone.getByRole("button", { name: "nhập trước, xuất trước" }).click();
    await phone.getByRole("button", { name: "Nộp đáp án" }).click();
    await expect(phone.getByText("Đã lưu trên máy, chờ gửi")).toBeVisible();
    await phone.screenshot({ path: "test-results/deck-phone.png", fullPage: true });

    // Meanwhile the right answer changes on Windows.
    await win.getByRole("radio", { name: "Đáp án đúng là lựa chọn 2 của câu 1", exact: true }).check();
    await win.getByRole("button", { name: "Duyệt bộ bài" }).click();
    await expect.poll(async () => (await (await study.request.get(baseURL + "/api/study?decks")).json()).decks[0].version).toBe(2);
    await context.setOffline(false);
    await expect.poll(async () => (await mine()).length, { timeout: 20_000 }).toBe(2);
    expect((await mine()).find((e: { kind: string }) => e.kind === "quiz")).toMatchObject({ deckVersion: 1, correct: true, answer: "nhập trước, xuất trước" });
    // The same deck again, now with the new answer, and the result is on Windows too.
    await phone.reload();
    await phone.getByLabel("Mã mở của máy này").fill(CODE);
    await phone.getByRole("button", { name: "Mở khóa" }).click();
    await lesson();
    await phone.getByRole("button", { name: "nhập trước, xuất trước" }).click();
    await phone.getByRole("button", { name: "Nộp đáp án" }).click();
    await expect(phone.getByText(/Chưa đúng/)).toBeVisible();
    expect((await deck()).length).toBe(1);
    await study.reload();
    await ready(study);
    expect((await (await study.request.get(baseURL + "/api/study")).json()).events.filter((e: { topicId: string }) => e.topicId === item.id).length).toBe(3);
    const denied = await browser.newContext({ baseURL });
    expect((await denied.request.get("/api/study?decks")).status()).toBe(401);
    await denied.close();
  } finally {
    await desktop.close();
    await context.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
});

test("Windows · Lượt học khi mất mạng còn nguyên sau khi đóng hẳn ứng dụng, gửi lại vẫn một lượt", async ({ page, baseURL }) => {
  test.skip(!process.env.STUDY_PACKAGED, "Chạy với đường dẫn tới bản desktop đã đóng gói.");
  // A short path: the browser cache cannot store files past the Windows path limit.
  const profile = mkdtempSync(path.join(tmpdir(), "study-"));
  const open = async () => {
    const app = await _electron.launch({
      executablePath: path.resolve(process.env.STUDY_PACKAGED!),
      env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: profile },
    });
    const launcher = await app.firstWindow();
    // The whole profile loses the server, service worker included: every request goes to a closed port.
    const network = (offline: boolean) =>
      app.evaluate(async ({ session }, off) => {
        await session.defaultSession.setProxy(
          off ? { proxyRules: "http://127.0.0.1:9", proxyBypassRules: "<-loopback>" } : { mode: "direct" },
        );
        await session.defaultSession.closeAllConnections();
      }, offline);
    const enter = async () => {
      const popup = app.waitForEvent("window");
      await launcher.getByRole("button", { name: "Vào học" }).click();
      return popup;
    };
    return { app, launcher, network, enter };
  };
  const unlock = async (win: Page) => {
    await win.getByLabel("Mã mở của máy này").fill(CODE);
    await win.getByRole("button", { name: "Mở khóa" }).click();
  };
  await signIn(page);
  await ready(page);
  const count = async () => (await read(page)).events.length;
  const before = await count();

  let { app, launcher, network, enter } = await open();
  try {
    await launcher.locator("#win-settings").evaluate((el) => void ((el as HTMLDetailsElement).open = true));
    await launcher.getByLabel("Địa chỉ Study Hub").fill(baseURL!);
    await launcher.getByLabel("Địa chỉ Study Hub").blur();
    await expect(launcher.getByRole("status")).toContainText("Bạn cần đăng nhập");
    let win = await enter();
    await win.getByLabel(/email/i).fill(OWNER.email);
    await win.getByLabel(/mật khẩu/i).fill(PASSWORD);
    await win.locator("button[type=submit]").click();
    await ready(win);
    await openSettings(win, "Thiết bị & Dữ liệu");
    await win.getByLabel("Mã mở mới").fill(CODE);
    await win.getByLabel("Nhập lại mã mở").fill(CODE);
    await win.getByLabel("Mật khẩu đăng nhập").fill(PASSWORD);
    await win.getByRole("button", { name: "Tin cậy máy này" }).click();
    await win.getByLabel("Phần muốn tải").selectOption("HSK 1");
    await win.getByRole("button", { name: "Tải về máy" }).click();
    await expect(win.getByText(/Đã sẵn sàng dùng khi mất mạng/)).toBeVisible();
    await nav(win, "Bài học");
    await win.getByRole("searchbox").fill("HSK 1");
    await win.locator(".sh-list .sh-row").filter({ hasNotText: "Đã học" }).first().click();
    await network(true);
    await win.getByRole("button", { name: "Xác nhận đã học" }).click();
    await expect(win.getByText("1 lượt chờ gửi.")).toBeVisible();
    await expect(win.getByRole("button", { name: "Gửi ngay" })).toBeEnabled();
    await app.close();
    expect(await count()).toBe(before);

    // Reopened without a network: same pack, same waiting answer.
    ({ app, launcher, network, enter } = await open());
    await expect(launcher.getByRole("status")).toContainText("Đã kết nối và đăng nhập");
    await network(true);
    await launcher.getByRole("button", { name: "Kiểm tra lại" }).click();
    await expect(launcher.getByRole("status")).toContainText("Không kết nối được máy chủ");
    win = await enter();
    await expect(win.getByRole("heading", { name: "Gói học đang khóa" })).toBeVisible();
    await unlock(win);
    await expect(win.getByText("1 lượt chờ gửi.")).toBeVisible();
    await win.screenshot({ path: "test-results/desktop-offline.png" });
    await network(false);
    await win.getByRole("button", { name: "Gửi ngay" }).click();
    await expect.poll(count).toBe(before + 1);
    await expect(win.getByText(/lượt chờ gửi/)).toHaveCount(0);
    await app.close();

    // Opened once more: signed in, nothing is sent twice.
    ({ app, launcher, network, enter } = await open());
    win = await enter();
    await unlock(win);
    await ready(win);
    await expect(win.getByText(/lượt chờ gửi/)).toHaveCount(0);
    expect(await count()).toBe(before + 1);
  } finally {
    await app.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
});

test("PWA · Đủ điều kiện cài, đăng xuất ở thư viện rồi Back không thấy gì, máy lạ không lưu gì", async ({ page }) => {
  await signIn(page);
  await ready(page);
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ id: "/hoc", start_url: "/hoc", scope: "/", display: "standalone" });
  expect(manifest.icons.map((i: { purpose?: string }) => i.purpose ?? "any")).toEqual(["any", "any", "maskable"]);
  for (const { src } of manifest.icons) expect((await page.request.get(src)).headers()["content-type"]).toBe("image/png");
  await expect(page.locator("link[rel=manifest]")).toHaveCount(1);
  await expect(page.locator("link[rel=apple-touch-icon]")).toHaveCount(1);
  if (test.info().project.use.channel === "msedge") {
    // What the browser itself says about installing this page.
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors.filter((e) => e.errorId !== "in-incognito")).toEqual([]);
  }
  await page.goto("/ghi-chu");
  await expect(page.getByRole("heading", { name: "Ghi chú" }).first()).toBeVisible();
  const cards = page.locator("main");
  await expect(cards).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).first().click();
  await expect(page).toHaveURL(/dang-nhap/);
  await page.goBack();
  await expect(page).toHaveURL(/dang-nhap/);
  await expect(page.getByRole("heading", { name: "Ghi chú" })).toHaveCount(0);
  const left = await page.evaluate(async () => ({
    databases: (await indexedDB.databases()).map((d) => d.name),
    caches: await caches.keys(),
    workers: (await navigator.serviceWorker.getRegistrations()).length,
  }));
  expect(left).toEqual({ databases: [], caches: [], workers: 0 });
});

test("Windows · Chuyển thư viện cũ về thư mục, hủy thì không mất gì, dọn xong trang chủ mở phần học", async ({ page, baseURL }, info) => {
  test.skip(!process.env.STUDY_PACKAGED, "Chạy với đường dẫn tới bản desktop đã đóng gói.");
  test.setTimeout(120_000);
  await signIn(page);
  await ready(page);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const bytes = Buffer.from("Tệp của thư viện cũ\n".repeat(30_000));
  await page.goto("/tai-lieu");
  await btn("Thêm mục").click();
  await btn("Tệp").click();
  await page.getByRole("dialog").locator("input[type=file]").setInputFiles({ name: "Giáo trình cũ.txt", mimeType: "text/plain", buffer: bytes });
  await btn("Lưu vào thư viện").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const old = async () => (await page.request.get("/api/library-move")).json();
  const before = await old();
  expect(before.items.length).toBeGreaterThan(0);
  const study = async () => {
    const { events, items } = await read(page);
    return { events, items: items.length, decks: (await (await page.request.get("/api/study?decks")).json()).decks };
  };
  const learned = await study();
  expect(learned.events.length).toBeGreaterThan(0);

  const profile = mkdtempSync(path.join(tmpdir(), "study-")), root = info.outputPath("Thư viện mới");
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(profile, "helper.json"), JSON.stringify({ address: baseURL }));
  const desktop = await _electron.launch({
    executablePath: path.resolve(process.env.STUDY_PACKAGED!),
    env: { ...(process.env as Record<string, string>), STUDY_HELPER_DATA: profile },
  });
  try {
    const launch = await desktop.firstWindow();
    let popup = desktop.waitForEvent("window");
    await launch.getByRole("button", { name: "Vào học" }).click();
    const lessons = await popup;
    await lessons.getByLabel(/email/i).fill(OWNER.email);
    await lessons.getByLabel(/mật khẩu/i).fill(PASSWORD);
    await lessons.locator("button[type=submit]").click();
    await ready(lessons);
    await desktop.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [folder] })) as never;
    }, root);
    popup = desktop.waitForEvent("window");
    void launch.evaluate(() => (window as unknown as { helper: { study: (s: string) => unknown } }).helper.study("library"));
    const win = await popup;
    await win.getByRole("button", { name: "Chọn thư mục" }).click();
    await win.getByRole("button", { name: "Chuyển từ máy chủ" }).click();
    await win.getByRole("button", { name: "Xem danh sách" }).click();
    const total = before.items.length;
    await expect(win.getByText("Từ thư viện cũ/Tài liệu/Giáo trình cũ.txt")).toBeVisible();
    expect(existsSync(path.join(root, "Từ thư viện cũ"))).toBe(false);
    await win.getByRole("button", { name: `Chuyển ${total} mục` }).click();
    await expect(win.getByText(`${total}/${total} mục`)).toBeVisible({ timeout: 60_000 });
    expect(readFileSync(path.join(root, "Từ thư viện cũ/Tài liệu/Giáo trình cũ.txt")).equals(bytes)).toBe(true);
    expect(readdirSync(path.join(root, ".study-hub/moved")).length).toBe(total + 1);
    await win.screenshot({ path: "test-results/move.png" });
    const same = await old();
    expect([same.items, same.tags, same.collections]).toEqual([before.items, before.tags, before.collections]);

    // Cancelled: nothing happens on the server.
    const clean = win.getByRole("button", { name: "Dọn trên máy chủ" });
    await clean.click();
    await expect(win.getByRole("dialog").getByRole("button", { name: "Dọn trên máy chủ" })).toBeDisabled();
    await win.getByRole("dialog").getByRole("button", { name: "Hủy" }).click();
    expect((await old()).items.length).toBe(total);
    await clean.click();
    await win.getByRole("dialog").getByLabel(/^Gõ số/).fill(String(total));
    await win.getByRole("dialog").getByRole("button", { name: "Dọn trên máy chủ" }).click();
    await expect(win.getByText(`Thư viện cũ trên máy chủ đã trống. Đã dọn ${total} mục.`)).toBeVisible({ timeout: 60_000 });
    const after = await old();
    expect([after.items, after.tags]).toEqual([[], []]);
    await page.goto("/");
    await expect(page).toHaveURL(/\/hoc$/);
    await ready(page);
    expect(await study()).toEqual(learned);
    await win.getByRole("button", { name: /^Tất cả/ }).first().click();
    await expect(win.getByRole("main").getByRole("button", { name: /Giáo trình cũ/ })).toBeVisible();
  } finally {
    await desktop.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
});

test("Web · Hướng dẫn mở cho khách, tài liệu gốc theo thư mục có mục lục, thư viện chia trang", async ({ page, request, baseURL }) => {
  test.setTimeout(120000);
  for (const path of ["/huong-dan", "/huong-dan/bat-dau"]) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  // The log of changes and the documents are the owner's. The answer is a redirect, never a page with status 200.
  for (const path of ["/huong-dan/co-gi-moi", "/hoc/tai-lieu", "/ghi-chu"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers().location, path).toContain("/dang-nhap");
  }
  expect((await request.get("/huong-dan/khong-co")).status()).toBe(404);
  await signIn(page);
  await ready(page);
  await page.goto("/huong-dan/co-gi-moi");
  await expect(page.locator(".doc-text")).toContainText("Mới nhất");

  await page.goto("/hoc/tai-lieu");
  const tree = page.getByRole("navigation", { name: "Thư mục tài liệu" });
  const text = page.locator(".doc-text");
  await expect(text.getByRole("heading", { name: "Kho kiến thức thử" })).toBeVisible();
  await tree.getByRole("link", { name: /^Tiếng Anh/ }).click();
  await expect(tree.getByRole("link", { name: /^TOEIC/ })).toBeVisible();
  // A link between two documents, down to the part it names.
  await text.getByRole("link", { name: "Ngữ pháp" }).click();
  await expect(page).toHaveURL(/file=english%2Freference%2Fgrammar\.md/);
  await expect(text.getByRole("heading", { name: "Thì hiện tại" })).toBeInViewport();
  await page.setViewportSize({ width: 1440, height: 800 });
  const toc = page.getByRole("navigation", { name: "Mục lục" }).getByRole("button");
  await expect(toc).toHaveCount(4);
  await toc.filter({ hasText: "Đảo ngữ" }).click();
  await expect(text.getByRole("heading", { name: "Đảo ngữ" })).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Đường dẫn" })).toContainText("Tra cứu");
  await page.getByLabel("Tìm tài liệu").fill("chu de cong so");
  await page.keyboard.press("Enter");
  const pager = page.getByRole("navigation", { name: "Phân trang" });
  await expect(pager).toContainText("1–30 trong 35");
  await pager.getByRole("link", { name: "Trang 2", exact: true }).click();
  await expect(page.locator(".doc-list li")).toHaveCount(5);
  await page.goto("/hoc/tai-lieu?q=chu+de+cong+so&page=99");
  await expect(pager).toContainText("31–35 trong 35");
  await page.goto("/hoc/tai-lieu?file=khong/co.md");
  await expect(page.getByText("Không có tài liệu này trong kho")).toBeVisible();

  await page.goto("/ghi-chu");
  for (let i = 1; i <= 31; i++) {
    await page.getByRole("button", { name: "Thêm mục", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Nội dung").fill("Ghi chú số " + i);
    await page.getByRole("button", { name: "Lưu vào thư viện", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  // An earlier test may have left a note of its own.
  await expect(pager).toContainText(/1–30 trong 3[1-9]/);
  await pager.getByRole("button", { name: "Trang 2", exact: true }).click();
  await expect(page).toHaveURL(baseURL + "/ghi-chu?page=2");
  await page.reload();
  await expect(pager).toContainText(/^31–(3\d) trong \1/);
  expect((await page.request.get("/tai-lieu/khong-co")).status()).toBe(404);
  await page.goto("/tai-lieu/khong-co");
  await expect(page.getByText("Không có mục này trong thư viện")).toBeVisible();
});

test("Kho kiến thức · đường dẫn gốc, yêu thích, đọc tiếp và xung đột", async ({ page, baseURL, browser }) => {
  await signIn(page);
  await ready(page);
  await page.goto("/hoc/tai-lieu?file=english%2Ftoeic%2F225%2Ftopics%2F01.md");
  await expect(page.locator(".sh-reading h1")).toHaveText("Quầy lễ tân");
  await expect(page.locator(".kb-path")).toContainText("TOEIC");
  for(const width of [320,360,768,901,1181,1440,1920]){
    await page.setViewportSize({width,height:840});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const toolbar=page.locator(".kb-reading .kb-actions");
    expect((await toolbar.boundingBox())!.height).toBeLessThan(54);
    if (width===360) {
      expect((await page.locator(".sh-reading").boundingBox())!.y).toBeLessThan(260);
      const options = page.getByLabel("Tùy chọn đọc");
      await options.click();
      await expect(page.getByLabel("Tăng cỡ chữ")).toBeInViewport();
      await page.screenshot({path:"test-results/reader-options.png"});
      await page.keyboard.press("Escape");
      await expect(options).toBeFocused();
    }
    if(width===360 || width===1440 || width===1920)await page.screenshot({path:"test-results/read-actions-"+width+".png"});
  }
  await page.setViewportSize({width:1440,height:840});
  const widthOf = async (selector:string) => (await page.locator(selector).boundingBox())!.width;
  const normal = await widthOf(".sh-reading");
  const treeToggle=page.locator(".doc-tree .fold-toggle");
  const tocToggle=page.locator(".toc .fold-toggle");
  await treeToggle.click();
  expect(await widthOf(".sh-reading")).toBeGreaterThan(normal + 160);
  await tocToggle.click();
  expect(await widthOf(".sh-reading")).toBeGreaterThan(normal + 300);
  await page.screenshot({path:"test-results/reader-wide.png"});
  await treeToggle.click();
  await tocToggle.click();
  expect(await widthOf(".sh-reading")).toBe(normal);
  const star = page.locator(".kb-reading").getByRole("button",{name:"Yêu thích"});
  const notes = page.locator(".sh-reader-tools").getByRole("button",{name:"Ghi chú",exact:true});
  expect(Math.abs((await notes.boundingBox())!.y-(await star.boundingBox())!.y)).toBeLessThan(6);
  await notes.click();
  await expect(page.locator(".sh-quick")).toBeVisible();
  const rightPanel=await page.locator(".sh-quick").boundingBox();
  const reader=await page.locator(".sh-reading").boundingBox();
  expect(reader!.x+reader!.width).toBeLessThanOrEqual(rightPanel!.x);
  await page.screenshot({path:"test-results/reader-note-panel.png"});
  await page.getByRole("button",{name:"Đóng ghi nhanh"}).click();
  await expect(page.locator(".sh-quick")).toBeHidden();
  await star.click();
  await expect(page.locator(".kb-reading [aria-pressed=true]")).toContainText("Đã yêu thích");
  const key = "lesson:topic-en-toeic-225-01";
  const state = async () => (await (await page.request.get("/api/study/reading?key="+key)).json()).state;
  await page.locator(".sh-reading").getByRole("heading",{name:"Nghe",exact:true}).evaluate(el=>el.scrollIntoView());
  await expect.poll(async()=> (await state())?.section).toBe("nghe");
  const result = await page.request.post("/api/study/reading",{headers:{Origin:baseURL!},data:{key,version:0,change:{favorite:false}}});
  expect(result.status()).toBe(409);
  expect((await state()).favorite).toBe(true);
  for(const width of [1440,768,360]){
    await page.setViewportSize({width,height:820});
    await page.goto("/hoc#library");
    await page.getByRole("button",{name:"Yêu thích",exact:true}).click();
    await page.locator(".reading-shelf li a").filter({hasText:"Quầy lễ tân"}).click();
    await expect(page.locator(".sh-reading").getByRole("heading",{name:"Nghe",exact:true})).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:"test-results/kho-"+width+".png"});
  }
  const mobile = await browser.newContext({baseURL,storageState:await page.context().storageState(),viewport:{width:375,height:790},hasTouch:true});
  try {
    const phone = await mobile.newPage();
    await page.context().setOffline(true);
    await page.locator(".sh-reading").getByRole("heading",{name:"Đọc",exact:true}).evaluate(el=>el.scrollIntoView());
    await expect(page.locator(".kb-reading")).toContainText("Chưa lưu");
    await page.close();
    await phone.goto("/hoc#library");
    await phone.locator(".reading-shelf a").filter({hasText:"Đọc tiếp · Quầy lễ tân"}).tap();
    const article=phone.locator(".sh-reading");
    await expect(article.getByRole("heading",{name:"Nghe",exact:true})).toBeInViewport();
    await article.getByRole("heading",{name:"Đọc",exact:true}).evaluate(el=>el.scrollIntoView());
    await expect.poll(async()=> (await (await mobile.request.get("/api/study/reading?key="+key)).json()).state.section).toBe("đọc");
    await phone.reload();
    await expect(article.getByRole("heading",{name:"Đọc",exact:true})).toBeInViewport();
    await expect(article.getByRole("navigation",{name:"Tài liệu cùng thư mục"})).toBeAttached();
  } finally {
    await mobile.close();
  }
});

test("Kho kiến thức · tìm không dấu, liên kết đến đề mục, lời giải và nhánh IELTS", async ({page}) => {
  await signIn(page);
  await ready(page);
  await page.goto("/hoc/tai-lieu?q=quay+le+tan");
  const result = page.locator(".doc-list a").filter({hasText:"Quầy lễ tân"});
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(page.locator(".sh-reading h1")).toHaveText("Quầy lễ tân");
  await page.goto("/hoc/tai-lieu?file=english%2Ftoeic%2F225%2Ftopics%2F01.md#vi%E1%BA%BFt");
  await expect(page.locator(".sh-reading").getByRole("heading",{name:"Viết",exact:true})).toBeInViewport();
  await page.goto("/hoc/tai-lieu?file=english%2Ftoeic%2F225%2Fanswers%2F12.md");
  await expect(page.locator("#kb-answers")).toContainText("Xác nhận đã học");
  await expect(page.locator(".sh-reading details")).toHaveCount(0);
  for (const [folder, label] of [["general-training","General Training"],["academic","Academic"]]) {
    await page.goto("/hoc/tai-lieu?file=" + encodeURIComponent("english/ielts/4.0-4.5/"+folder+"/01.md"));
    await expect(page.locator(".sh-reading").getByRole("button",{name:label,exact:true})).toHaveAttribute("aria-pressed","true");
  }
});

test("Kho kiến thức · đóng mở thư mục tại chỗ và xem sơ đồ Mermaid", async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page);
  await ready(page);
  await page.setViewportSize({width:1440,height:850});
  await page.goto("/hoc/tai-lieu");
  const tree=page.getByRole("navigation",{name:"Thư mục tài liệu"});
  const toggle=async (name:string)=>tree.getByRole("button",{name,exact:true}).click();
  const start=page.url();
  for(const label of ["Tiếng Anh","TOEIC","225","Bài theo chủ đề"])await toggle("Mở rộng "+label);
  expect(page.url()).toBe(start);
  await expect(tree.getByRole("link",{name:"Quầy lễ tân"})).toBeVisible();
  await expect(tree.getByText("1–10 / 47")).toBeVisible();
  await toggle("Các mục sau");
  await expect(tree.getByText("11–20 / 47")).toBeVisible();
  await toggle("Thu gọn TOEIC");
  await expect(tree.getByText("11–20 / 47")).not.toBeVisible();
  await toggle("Mở rộng TOEIC");
  await expect(tree.getByText("11–20 / 47")).toBeVisible();
  await page.goto("/hoc/tai-lieu?file=english%2Freference%2Fchart.md");
  const diagrams=page.locator(".kb-diagram");
  await expect(diagrams).toHaveCount(3);
  const first=diagrams.first();
  const graphic=first.locator(":scope > .kb-graph img");
  await expect.poll(()=>graphic.evaluateAll(nodes=>(nodes[0] as HTMLImageElement)?.naturalWidth ?? 0)).toBeGreaterThan(0);
  await page.screenshot({path:"test-results/reader-mermaid.png"});
  const docWidth=async()=> (await page.locator(".doc-text").boundingBox())!.width;
  const original=await docWidth();
  await page.locator(".doc-tree .fold-toggle").click();
  await page.locator(".toc .fold-toggle").click();
  expect(await docWidth()).toBeGreaterThan(original+300);
  await page.getByLabel("Tùy chọn đọc").click();
  await page.getByLabel("Tăng cỡ chữ").click();
  await expect(page.locator(".doc-text")).toHaveCSS("font-size","18px");
  await first.getByRole("button",{name:"Mã nguồn"}).click();
  await expect(page.getByLabel("Tăng cỡ chữ")).toBeHidden();
  await expect(first.locator("pre")).toContainText("flowchart LR");
  await first.getByRole("button",{name:"Sơ đồ",exact:true}).click();
  await first.getByRole("button",{name:"Phóng to sơ đồ"}).click();
  const modal=page.getByRole("dialog",{name:"Xem sơ đồ"});
  await modal.getByRole("button",{name:"Phóng to",exact:true}).click();
  await expect(modal.locator("output")).toHaveText("125%");
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await diagrams.nth(1).scrollIntoViewIfNeeded();
  await expect(diagrams.nth(1).locator(":scope > .kb-graph img")).toBeVisible();
  await diagrams.last().scrollIntoViewIfNeeded();
  await expect(diagrams.last().locator("pre")).toContainText("invalidDiagram");
  await expect(page.locator("pre code.language-ts")).toHaveText("const a = 1;");
  await page.setViewportSize({width:360,height:780});
  await page.getByRole("button",{name:"Thư mục tài liệu"}).click();
  await toggle("Mở rộng TOEIC");
  await expect(tree.getByRole("button",{name:"Mở rộng 225"})).toBeVisible();
  await page.screenshot({path:"test-results/tree-mobile.png"});
  await page.keyboard.press("Escape");
  await expect(tree).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("Thử mật khẩu liên tục bị chặn", async ({ page }) => {
  for (let i = 0; i < 6; ++i) {
    await signIn(page, OWNER.email, "sai-mat-khau-" + i);
    await expect(page.getByText(/không đúng|quá nhiều lần/)).toBeVisible();
  }
  await expect(page.getByText(/quá nhiều lần/)).toBeVisible();
  await signIn(page);
  await expect(page.getByText(/quá nhiều lần/)).toBeVisible();
});

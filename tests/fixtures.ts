import {
  test as base,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import path from "node:path";

// Every test gets its own empty history, so files and tests can run side by side.
type Fixtures = {
  space: string;
  folder: string;
  // Another signed-in device of the same owner.
  device: (options?: BrowserContextOptions) => Promise<Page>;
};
export const test = base.extend<Fixtures>({
  space: async ({}, provide, info) => {
    await provide(info.testId.replace(/[^a-z0-9]/gi, "") + info.retry);
  },
  folder: async ({ space }, provide) => {
    await provide(
      path.join(
        ".storage/study-demo",
        "test-" + process.env.STUDY_TEST_RUN,
        space,
      ),
    );
  },
  context: async ({ context, space, baseURL }, provide) => {
    await context.addCookies([{ name: "study-space", value: space, url: baseURL! }]);
    await provide(context);
  },
  request: async ({ context }, provide) => provide(context.request),
  device: async ({ browser, space, baseURL }, provide) => {
    const open: Page[] = [];
    await provide(async (options) => {
      const context = await browser.newContext({ baseURL, ...options });
      await context.addCookies([{ name: "study-space", value: space, url: baseURL! }]);
      const page = await context.newPage();
      open.push(page);
      return page;
    });
    for (const page of open) await page.context().close();
  },
});
export { expect } from "@playwright/test";
export const phone = {
  viewport: { width: 360, height: 790 },
  isMobile: true,
  hasTouch: true,
};

// The main navigation. "Luyện tập" also carries the number of cards that are due.
export const nav = (page: Page, name: "Hôm nay" | "Luyện tập" | "Bài học" | "Lộ trình" | "Tiến độ") =>
  page.getByRole("navigation").getByRole("button", { name: new RegExp("^" + name) }).click();
export async function practise(page: Page, tab: "Ôn đến hạn" | "Luyện gõ" | "Theo kỹ năng" | "Xếp câu & Trò chơi") {
  await nav(page, "Luyện tập");
  await page.getByRole("group", { name: "Phần luyện tập" }).getByRole("button", { name: tab }).click();
}
export async function openSettings(page: Page, tab: "Học tập & Giao diện" | "Thiết bị & Dữ liệu") {
  await page.getByRole("button", { name: /^Cài đặt/ }).click();
  await page.getByRole("group", { name: "Phần cài đặt" }).getByRole("button", { name: tab }).click();
}

// Opens the app and waits until it has data, so a click is never lost before React is ready.
export async function home(page: Page) {
  await page.goto("/hoc");
  await page.getByText("Kho thử trên máy").waitFor();
}

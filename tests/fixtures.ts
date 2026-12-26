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

// Opens the app and waits until it has data, so a click is never lost before React is ready.
export async function home(page: Page) {
  await page.goto("/hoc");
  await page.getByText("Kho thử trên máy").waitFor();
}

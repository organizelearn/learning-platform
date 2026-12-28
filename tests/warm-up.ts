import { chromium, type FullConfig } from "@playwright/test";

// The first visit compiles the page and may reload it. Do that before any test starts.
export default async function warmUp(config: FullConfig) {
  const { baseURL, channel } = config.projects[0].use;
  const browser = await chromium.launch({ channel });
  const page = await browser.newPage({ baseURL });
  for (const path of ["/khong-co", "/huong-dan", "/huong-dan/bat-dau", "/huong-dan/co-gi-moi"]) await page.goto(path);
  await page.goto("/hoc");
  await page.getByText("Kho thử trên máy").waitFor({ timeout: 60000 });
  // Compiling the upload routes during an edit can trigger a full dev-server reload.
  await page.request.get("/api/study/image");
  await page.request.get("/api/study/image/warm-up");
  await page.request.get("/manifest.webmanifest");
  await page.waitForTimeout(1500);
  await browser.close();
}

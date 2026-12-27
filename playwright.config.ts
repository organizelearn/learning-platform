import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3159";
// Shared with the workers, so a test can place dated receipts in this run's own folder.
process.env.STUDY_TEST_RUN ??= Date.now().toString();
export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/warm-up.ts",
  testMatch: "*.e2e.ts",
  // Needs a production build and its own server, see npm run test:account.
  testIgnore: ["account/**", "helper/**"],
  // One server for all. Each test has its own history, see tests/fixtures.ts.
  fullyParallel: true,
  workers: 4,
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL,
    actionTimeout: 15000,
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: {
    command: "npm run demo -- --port 3159",
    env: {
      STUDY_TEST_RUN: process.env.STUDY_TEST_RUN,
      BETTER_AUTH_URL: baseURL,
      // Never the real service, also when the machine has a key for it.
      GEMINI_API_KEY: "",
    },
    url: baseURL + "/api/study",
    reuseExistingServer: false,
    timeout: 120000,
  },
});

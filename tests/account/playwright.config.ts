import { defineConfig } from "@playwright/test";

// The signed-in app: production build, real sign-in and an empty embedded Postgres.
// Run `npm run build` first. Nothing here reads .env or a real database.
const baseURL = "http://localhost:3160";
export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  // One owner and one database, so the tests run in order.
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  outputDir: "../../test-results/account",
  use: {
    baseURL,
    actionTimeout: 15000,
    // Requests, console and screens of a failed test. CI keeps them with the pictures.
    trace: "retain-on-failure",
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: {
    command: "npx tsx tests/account/server.ts",
    cwd: "../..",
    url: baseURL + "/dang-nhap",
    reuseExistingServer: false,
    timeout: 60000,
  },
});

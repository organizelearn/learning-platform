import { defineConfig } from "@playwright/test";

// Starts the real Windows helper with an empty settings folder. No web server is needed.
export default defineConfig({ testDir: ".", testMatch: "*.e2e.ts", workers: 1, timeout: 60000 });

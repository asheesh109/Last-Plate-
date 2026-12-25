import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: process.env.CI ? "chromium" : "chrome",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5173/api/v1/health",
    reuseExistingServer: !process.env.CI,
    timeout: 90000,
  },
});

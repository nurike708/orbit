import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  workers: 1,
  timeout: 30000,
  expect: { timeout: 6000 },
  use: {
    actionTimeout: 7000,
    baseURL: process.env.ORBIT_URL || "http://127.0.0.1:3252",
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1440, height: 900 },
  },
  webServer: process.env.ORBIT_URL
    ? undefined
    : {
        command: "npm run start -- -H 127.0.0.1 -p 3252",
        url: "http://127.0.0.1:3252",
        reuseExistingServer: true,
      },
});

import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e", testMatch: "portal.spec.ts", fullyParallel: false, workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { channel: process.env.PLAYWRIGHT_CHANNEL || undefined, baseURL: "http://127.0.0.1:43187", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: { command: "node dist/index.js", url: "http://127.0.0.1:43187/api/health", reuseExistingServer: false, env: { PORT: "43187", NODE_ENV: "production", CLERK_PORTAL_ORIGIN: "http://127.0.0.1:43187", ALLOWED_ORIGINS: "http://127.0.0.1:43187", CLERK_ALLOW_LOCAL_STUDENT_PREVIEW: "false" } },
});


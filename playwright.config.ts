import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3410";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, colorScheme: "light", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: process.env.PLAYWRIGHT_PRODUCTION === "1"
      ? "npm run start -- --hostname 127.0.0.1 --port 3410"
      : "npm run dev -- --hostname 127.0.0.1 --port 3410",
    url: baseURL,
    stdout: "ignore",
    stderr: "pipe",
    env: { PORTFOLIO_MODE: "demo", SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "" },
    timeout: 90_000,
  },
});

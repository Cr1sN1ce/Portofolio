import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3410";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH}, colorScheme: "light", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: process.env.PLAYWRIGHT_PRODUCTION === "1"
      ? "npm run start -- --hostname localhost --port 3410"
      : `npm run dev -- ${process.env.PLAYWRIGHT_WEBPACK === "1" ? "--webpack " : ""}--hostname localhost --port 3410`,
    url: baseURL,
    stdout: "ignore",
    stderr: "pipe",
    env: { PORTFOLIO_E2E_FIXTURES: "1", PORTFOLIO_MODE: "demo", SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "" },
    timeout: 90_000,
  },
});

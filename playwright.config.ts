import { defineConfig, devices } from "@playwright/test";

// الافتراضي: النسخة المنشورة. HEALTHMATE_LOCAL=1 بيشغّل الاختبارات على dist محليًا (أسرع، ومفيش طلبات على الموقع الحقيقي).
const local = process.env.HEALTHMATE_LOCAL === "1";
const localURL = "http://127.0.0.1:4173/HEALTHMATE/";
const baseURL = local ? localURL : process.env.HEALTHMATE_BASE_URL ?? "https://steven556-maker.github.io/HEALTHMATE/";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
    ignoreHTTPSErrors: false,
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  webServer: local ? { command: "npm run preview -- --port 4173 --strictPort", url: localURL, reuseExistingServer: true, timeout: 120_000 } : undefined,
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1365, height: 900 } } },
    { name: "mobile-chromium", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
});

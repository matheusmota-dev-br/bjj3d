// QA suite (separate from apps/web/e2e). Run: pnpm test:e2e  (or npx playwright test -c qa/playwright.config.ts)
// Uses the dev server on :5173 if it is already running, otherwise starts one.
// Chromium: the one pinned by Playwright if installed, else the newest cached build (see scripts/browser.mjs).
import { defineConfig, devices } from "@playwright/test";
// @ts-ignore plain JS helper
import { chromiumPath } from "./scripts/browser.mjs";

const PORT = Number(process.env.QA_PORT ?? 5173);
const launchOptions = {
  executablePath: chromiumPath(),
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"],
};

export default defineConfig({
  testDir: "e2e",
  outputDir: "results/test-output",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [["list"], ["json", { outputFile: "results/e2e-report.json" }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", launchOptions },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices["Pixel 7"].userAgent, launchOptions } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    cwd: "../apps/web",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

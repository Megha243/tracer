import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E configuration for Tracer.
 *
 * By default, tests run against the deployed staging environment.
 * Set BASE_URL env to test against a local dev server instead:
 *   BASE_URL=http://localhost:5173 npx playwright test
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false, // Tests share state (login → create → filter) — run sequentially
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1, // Sequential execution for stateful smoke flow
  reporter: process.env.CI ? "junit" : "html",
  timeout: 30_000,

  use: {
    baseURL: process.env.BASE_URL || "https://dfcl7ni0z7odm.cloudfront.net",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  /* Optionally start both backend + frontend for local runs */
  // webServer: [
  //   {
  //     command: "cd backend && uvicorn app.main:app --port 8000",
  //     port: 8000,
  //     reuseExistingServer: !process.env.CI,
  //   },
  //   {
  //     command: "cd frontend && npm run dev",
  //     port: 5173,
  //     reuseExistingServer: !process.env.CI,
  //   },
  // ],
});

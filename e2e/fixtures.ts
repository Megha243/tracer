import { test as base, expect, Page } from "@playwright/test";
import path from "path";
import fs from "fs";

/**
 * Shared test fixtures for Tracer E2E tests.
 *
 * Provides authenticated page context and helper utilities.
 */

// Seed user credentials (from backend/scripts/seed.py)
export const OWNER = {
  email: "alice@tracer.dev",
  password: "Test1234!",
  username: "alice_owner",
};

export const DEV_USER = {
  email: "bob@tracer.dev",
  password: "Test1234!",
  username: "bob_dev",
};

const AUTH_STATE_FILE = path.join(__dirname, ".auth-state.json");

/**
 * Login helper — fills credentials and submits login form.
 * Includes retry logic for rate-limited environments.
 */
export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill("#login-email", email);
  await page.fill("#login-password", password);
  await page.click("button.auth__submit");

  // Wait for navigation away from login page (flexible URL matching)
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });
}

/**
 * Setup: authenticate once and save storage state for reuse.
 * Call this in globalSetup or a setup project.
 */
export async function loginAndSaveState(page: Page) {
  await login(page, OWNER.email, OWNER.password);
  await page.context().storageState({ path: AUTH_STATE_FILE });
}

/**
 * Check if a valid auth state file exists.
 */
export function hasAuthState(): boolean {
  return fs.existsSync(AUTH_STATE_FILE);
}

/**
 * Extended test fixture that provides a pre-authenticated page.
 */
export const test = base.extend<{ authedPage: Page }>({
  authedPage: async ({ page }, use) => {
    await login(page, OWNER.email, OWNER.password);
    await use(page);
  },
});

export { expect };

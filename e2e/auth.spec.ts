import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Test: Authentication flows
 *
 * Covers: login, logout, invalid credentials, register page access
 */
test.describe("Authentication", () => {
  test("should display login page with form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.locator("#login-password")).toBeVisible();
    await expect(page.locator("button.auth__submit")).toHaveText("Sign in");
  });

  test("should reject invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#login-email", "wrong@example.com");
    await page.fill("#login-password", "WrongPass1!");
    await page.click("button.auth__submit");

    // Should show error alert
    await expect(page.locator('[role="alert"]')).toBeVisible({ timeout: 10000 });
  });

  test("should login successfully with valid credentials", async ({ page }) => {
    await login(page, OWNER.email, OWNER.password);

    // Should reach dashboard (home or projects)
    await expect(page).toHaveURL(/\/(projects)?$/);
    // Navigation should show user context (e.g., Sign out visible)
    await expect(page.locator("text=Sign out")).toBeVisible({ timeout: 10000 });
  });

  test("should logout successfully", async ({ page }) => {
    await login(page, OWNER.email, OWNER.password);
    await page.click("text=Sign out");

    // Should redirect to login
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test("should navigate to register page", async ({ page }) => {
    await page.goto("/login");
    await page.click("text=Create one");
    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator("#reg-username")).toBeVisible();
    await expect(page.locator("#reg-email")).toBeVisible();
  });

  test("should redirect unauthenticated user to login", async ({ page }) => {
    await page.goto("/issues");
    await expect(page).toHaveURL(/\/login/);
  });
});

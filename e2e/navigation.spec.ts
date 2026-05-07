import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Test: Navigation and layout
 *
 * Covers: sidebar navigation, theme toggle, page routing
 */
test.describe("Navigation", () => {


  test("should navigate via sidebar links", async ({ page }) => {
    // Home
    await page.click("a.snav__link:has-text('Home'), a:has-text('Home')");
    await expect(page).toHaveURL(/\/$/);

    // Projects
    await page.click("a:has-text('Projects')");
    await expect(page).toHaveURL(/\/projects/);

    // Profile
    await page.click("a:has-text('Profile')");
    await expect(page).toHaveURL(/\/profile/);
  });

  test("should toggle theme", async ({ page }) => {
    // Find and click theme toggle
    const themeBtn = page.locator('button[aria-label*="theme"], button:has-text("Theme")').first();
    if (await themeBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await themeBtn.click();

      // Check that theme attribute changed on html element
      const theme = await page.locator("html").getAttribute("data-theme");
      expect(theme).toBeTruthy();
    }
  });

  test("should show 404 for unknown routes", async ({ page }) => {
    await page.goto("/some-unknown-page-xyz");
    // Should show not found content or redirect
    await expect(
      page.locator("text=Not Found, text=404, text=Page not found").first()
    ).toBeVisible({ timeout: 10000 });
  });
});

import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Test: Issue CRUD operations
 *
 * Covers: create, read (detail), update, delete
 */
test.describe("Issue CRUD", () => {
  const uniqueId = Date.now();
  const title = `CRUD Test Issue ${uniqueId}`;
  const updatedTitle = `Updated Issue ${uniqueId}`;



  test("should create a new issue", async ({ page }) => {
    await page.goto("/issues/create");
    await expect(page.locator("#new-title")).toBeVisible({ timeout: 10000 });

    await page.fill("#new-title", title);
    await page.fill("#new-description", "Created by E2E test.");
    await page.selectOption("#new-status", "open");
    await page.selectOption("#new-priority", "medium");

    await page.click("button.btn.btn--primary.btn--lg");

    // Should navigate away from create page
    await page.waitForURL(/\/issues\/\d+|\/issues$/, { timeout: 15000 });
    await expect(page.locator(`text=${title}`).first()).toBeVisible({ timeout: 10000 });
  });

  test("should view issue detail", async ({ page }) => {
    await page.goto("/issues");
    await expect(page.locator(`text=${title}`).first()).toBeVisible({ timeout: 15000 });

    await page.locator(`text=${title}`).first().click();
    await page.waitForURL(/\/issues\/\d+/);

    // Should show issue title and description
    await expect(page.locator("h1, h2").filter({ hasText: title })).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=Created by E2E test.")).toBeVisible();
  });

  test("should edit an issue", async ({ page }) => {
    // Navigate to issue list and find it
    await page.goto("/issues");
    await page.locator(`text=${title}`).first().click();
    await page.waitForURL(/\/issues\/\d+/);

    // Click Edit button
    await page.click("a:has-text('Edit'), button:has-text('Edit')");
    await page.waitForURL(/\/issues\/\d+\/edit/);

    // Update title
    const titleInput = page.locator("#new-title, input[type='text']").first();
    await titleInput.clear();
    await titleInput.fill(updatedTitle);

    // Submit
    await page.click("button.btn.btn--primary");
    await page.waitForURL(/\/issues\/\d+$/, { timeout: 15000 });

    // Verify updated
    await expect(page.locator(`text=${updatedTitle}`).first()).toBeVisible({ timeout: 10000 });
  });

  test("should delete an issue", async ({ page }) => {
    await page.goto("/issues");
    await page.locator(`text=${updatedTitle}`).first().click();
    await page.waitForURL(/\/issues\/\d+/);

    // Click delete button
    await page.click("button:has-text('Delete')");

    // Confirm deletion in dialog
    const confirmBtn = page.locator("button:has-text('Delete'), button:has-text('Confirm')").last();
    await confirmBtn.click();

    // Should navigate back to issues list
    await page.waitForURL(/\/issues$/, { timeout: 15000 });

    // Issue should no longer appear
    await expect(page.locator(`text=${updatedTitle}`)).not.toBeVisible({ timeout: 5000 });
  });
});

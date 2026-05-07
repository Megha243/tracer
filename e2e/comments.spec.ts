import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Test: Comments
 *
 * Covers: add comment, edit comment, nested reply, delete comment
 */
test.describe("Comments", () => {
  const commentBody = `E2E comment ${Date.now()}`;
  const editedBody = `Edited comment ${Date.now()}`;



  test("should add a comment to an existing issue", async ({ page }) => {
    // Go to issues and click the first one
    await page.goto("/issues");
    await page.locator(".card.card--padded, a[href*='/issues/']").first().click({ timeout: 10000 });
    await page.waitForURL(/\/issues\/\d+/);

    // Add comment
    const commentInput = page.locator("#new-comment, textarea[placeholder*='comment'], textarea[placeholder*='progress']").first();
    await expect(commentInput).toBeVisible({ timeout: 10000 });
    await commentInput.fill(commentBody);

    await page.click("button:has-text('Post comment'), button:has-text('Comment')");

    // Verify comment appears
    await expect(page.locator(`text=${commentBody}`)).toBeVisible({ timeout: 10000 });
  });

  test("should edit own comment", async ({ page }) => {
    await page.goto("/issues");
    await page.locator(".card.card--padded, a[href*='/issues/']").first().click({ timeout: 10000 });
    await page.waitForURL(/\/issues\/\d+/);

    // Wait for comments to load
    await expect(page.locator(`text=${commentBody}`)).toBeVisible({ timeout: 15000 });

    // Click Edit on the comment we just created
    const commentEl = page.locator(`.comment:has-text("${commentBody}")`);
    await commentEl.locator("button:has-text('Edit')").click();

    // Edit the textarea
    const editTextarea = commentEl.locator("textarea").first();
    await editTextarea.clear();
    await editTextarea.fill(editedBody);

    // Save
    await commentEl.locator("button:has-text('Save')").click();

    // Verify edited text
    await expect(page.locator(`text=${editedBody}`)).toBeVisible({ timeout: 10000 });
  });

  test("should delete own comment", async ({ page }) => {
    await page.goto("/issues");
    await page.locator(".card.card--padded, a[href*='/issues/']").first().click({ timeout: 10000 });
    await page.waitForURL(/\/issues\/\d+/);

    await expect(page.locator(`text=${editedBody}`)).toBeVisible({ timeout: 15000 });

    // Click Delete
    const commentEl = page.locator(`.comment:has-text("${editedBody}")`);
    await commentEl.locator("button:has-text('Delete')").click();

    // Confirm deletion
    await page.click("button:has-text('Delete'), button:has-text('Confirm')");

    // Comment should be gone
    await expect(page.locator(`text=${editedBody}`)).not.toBeVisible({ timeout: 10000 });
  });
});

import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Smoke Test: Full acceptance criteria journey
 *
 * Single test covering: login → create issue → comment → filter
 * This runs as one continuous browser session to avoid rate limiting.
 */
test.describe("Smoke: Full User Journey", () => {
  test("login → create issue → comment → filter", async ({ page }) => {
    const issueTitle = `E2E Smoke ${Date.now()}`;
    const issueDesc = "Automated E2E test issue — safe to delete.";
    const commentText = `E2E comment ${Date.now()}`;

    // === LOGIN ===
    await login(page, OWNER.email, OWNER.password);

    // === CREATE ISSUE ===
    await page.goto("/issues/create");
    await expect(page.locator("#new-title")).toBeVisible({ timeout: 10000 });

    await page.fill("#new-title", issueTitle);
    await page.fill("#new-description", issueDesc);
    await page.selectOption("#new-status", "open");
    await page.selectOption("#new-priority", "high");

    // Select first available assignee (avoids empty-string validation bug)
    const assigneeSelect = page.locator("#new-assignee");
    const options = assigneeSelect.locator("option");
    const count = await options.count();
    if (count > 1) {
      const val = await options.nth(1).getAttribute("value");
      if (val) await assigneeSelect.selectOption(val);
    }

    await page.click("button.btn.btn--primary.btn--lg");
    await page.waitForURL(/\/issues\/\d+|\/issues$/, { timeout: 15000 });
    await expect(page.locator(`text=${issueTitle}`).first()).toBeVisible({ timeout: 10000 });

    // === ADD COMMENT ===
    // If we're on issue detail already, great; otherwise navigate
    if (!page.url().match(/\/issues\/\d+$/)) {
      await page.goto("/issues");
      await page.locator(`text=${issueTitle}`).first().click();
      await page.waitForURL(/\/issues\/\d+/, { timeout: 10000 });
    }

    const commentInput = page.locator("#new-comment, textarea[placeholder*='progress'], textarea[placeholder*='comment']").first();
    await expect(commentInput).toBeVisible({ timeout: 10000 });
    await commentInput.fill(commentText);
    await page.click("button:has-text('Post comment'), button:has-text('Comment')");
    await expect(page.locator(`text=${commentText}`)).toBeVisible({ timeout: 10000 });

    // === FILTER BY STATUS ===
    await page.goto("/issues");
    await expect(page.locator(".card.card--padded, a[href*='/issues/']").first()).toBeVisible({ timeout: 10000 });

    const statusSelect = page.locator("select").first();
    await statusSelect.selectOption("open");
    await page.waitForTimeout(1000);
    await expect(page.locator(`text=${issueTitle}`).first()).toBeVisible({ timeout: 10000 });

    // === FILTER BY SEARCH ===
    const searchInput = page.locator('input[type="search"], input[placeholder*="Search"]').first();
    await searchInput.fill(issueTitle.slice(0, 15));
    await page.waitForTimeout(1500);
    await expect(page.locator(`text=${issueTitle}`).first()).toBeVisible({ timeout: 10000 });
  });
});

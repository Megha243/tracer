import { test, expect, login, OWNER } from "./fixtures";

/**
 * E2E Test: Project operations
 *
 * Covers: create project, view project, Kanban board interaction
 */
test.describe("Projects", () => {
  const projectTitle = `E2E Project ${Date.now()}`;



  test("should navigate to projects page", async ({ page }) => {
    await page.click("text=Projects");
    await page.waitForURL(/\/projects/);
    await expect(page.locator("text=Projects").first()).toBeVisible({ timeout: 10000 });
  });

  test("should create a new project", async ({ page }) => {
    await page.goto("/projects/new");
    await expect(page.locator("input[type='text']").first()).toBeVisible({ timeout: 10000 });

    // Fill title
    await page.locator("input[type='text']").first().fill(projectTitle);

    // Fill description if textarea is present
    const descField = page.locator("textarea").first();
    if (await descField.isVisible()) {
      await descField.fill("Created by E2E test automation.");
    }

    // Submit
    await page.click("button.btn.btn--primary");

    // Should navigate to project detail or projects list
    await page.waitForURL(/\/projects(\/\d+)?$/, { timeout: 15000 });
  });

  test("should view project detail with board", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator(`text=${projectTitle}`).first()).toBeVisible({ timeout: 15000 });

    // Click on the project
    await page.locator(`text=${projectTitle}`).first().click();
    await page.waitForURL(/\/projects\/\d+/);

    // Should see board columns or project details
    await expect(
      page.locator("text=Open, text=In Progress, text=Closed, text=Board, text=Details").first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("should create issue from project board", async ({ page }) => {
    await page.goto("/projects");
    await page.locator(`text=${projectTitle}`).first().click();
    await page.waitForURL(/\/projects\/\d+/);

    // Click "+ New Issue" or "+ Add" button
    const newIssueBtn = page.locator("button:has-text('New Issue'), button:has-text('+ Add')").first();
    if (await newIssueBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await newIssueBtn.click();

      // Fill in drawer form
      const drawerTitle = page.locator("#drawer-title");
      if (await drawerTitle.isVisible({ timeout: 3000 }).catch(() => false)) {
        await drawerTitle.fill(`Board Issue ${Date.now()}`);
        const drawerDesc = page.locator("#drawer-desc");
        if (await drawerDesc.isVisible()) {
          await drawerDesc.fill("Created from project board.");
        }
        await page.click("button:has-text('Create')");
        await page.waitForTimeout(2000);
      }
    }
  });
});

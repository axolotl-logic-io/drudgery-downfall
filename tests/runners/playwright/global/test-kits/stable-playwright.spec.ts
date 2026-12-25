import { expect, test } from "@playwright/test";
import { open } from "#tests/runners/playwright/shared/stable/playwright.ts";

// This test answers every request itself, so none reaches the site.
test.use({ baseURL: "https://playwright-helpers.test" });

test.describe("stable Playwright helpers", () => {
  test("opening a route waits for its expected redirect", async ({ page }) => {
    await page.route("**/protected", async (route) => {
      await route.fulfill({
        contentType: "text/html",
        body: "<html data-hydrated><main>Loading</main></html>",
      });
    });
    const deadline = 1000;
    page.setDefaultNavigationTimeout(deadline);
    await expect(
      open(page, "/protected", { destinationUrl: "/login" }),
    ).rejects.toThrow("waitForURL");
  });
});

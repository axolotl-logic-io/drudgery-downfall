import { expect, test } from "@playwright/test";
import {
  click,
  open,
  settled,
  waitForCondition,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";

const SAVE = "Save";
const SAVED = "Saved";
const DESTINATION = "Tasks";

// These tests answer every request themselves, so none reaches the site.
test.use({ baseURL: "https://playwright-helpers.test" });

test.describe("stable Playwright helpers", () => {
  test("an ordinary action works when the title is empty", async ({ page }) => {
    await page.setContent(`
      <!doctype html>
      <html lang="en" data-hydrated>
        <title></title>
        <main>
          <h1>Reading list</h1>
          <button onclick="this.textContent = '${SAVED}'">${SAVE}</button>
        </main>
      </html>
    `);
    await click(page.getByRole(...named("button", SAVE)));
    await expect(page.getByRole(...named("button", SAVED))).toBeVisible();
  });

  test("a stale title does not make the page ready", async ({ page }) => {
    await page.setContent("<title>Timer setup</title><main></main>");
    const deadline = 500;
    page.setDefaultTimeout(deadline);
    await expect(settled(page, { title: "Running timer" })).rejects.toThrow(
      "waitForFunction",
    );
  });

  test("a shared title does not make the destination ready", async ({
    page,
  }) => {
    const title = "Drudgery's Downfall";
    await page.setContent(`
      <!doctype html>
      <html lang="en">
        <title>${title}</title>
        <main><h1>Grimoire Overview</h1></main>
      </html>
    `);
    const destination = page.getByRole(...named("heading", DESTINATION));
    const deadline = 500;
    page.setDefaultTimeout(deadline);
    await expect(settled(page, { title, destination })).rejects.toThrow(
      "locator.waitFor",
    );
  });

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

  test("the named poll samples in the page and reports its deadline", async ({
    page,
  }) => {
    await page.setContent("<main></main>");
    const limit = 1000;
    await waitForCondition(
      page,
      "Ornament paint",
      () =>
        page.evaluate(() => {
          const main = document.body.firstElementChild;
          if (main?.textContent === "Painted") {
            return true;
          }
          requestAnimationFrame(() => {
            if (main !== null) {
              main.textContent = "Painted";
            }
          });
          return false;
        }),
      limit,
    );
    const deadline = 100;
    await expect(
      waitForCondition(page, "Another ornament", () => false, deadline),
    ).rejects.toThrow("Another ornament never appeared within 100 ms");
  });
});

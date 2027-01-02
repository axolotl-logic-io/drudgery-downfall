import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { fillNewGoal } from "#tests/runners/playwright/shared/new-goal-test-kit.ts";
import { click, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

test.describe("starting a goal", () => {
  test("focuses New passage on its page, and not when the page loads again", async ({
    account,
    page,
  }) => {
    await logIn(page, account, "/goals");
    await fillNewGoal(page, "Fox den");
    await click(page.getByRole(...named("button", t("newGoal.start"))));
    await expect(page.getByRole(...named("heading", "Fox den", { level: 1 }))).toBeVisible();
    const newPassage = page.getByRole(...named("button", t("goalOverview.allPassages.newPassage")));
    await expect(newPassage).toBeFocused();

    await open(page, new URL(page.url()).pathname);
    await expect(newPassage).toBeVisible();
    await expect(newPassage).not.toBeFocused();
  });

  test("leaves the form closed and empty for someone who goes back", async ({ account, page }) => {
    await logIn(page, account, "/goals");
    await fillNewGoal(page, "Fox den");
    await click(page.getByRole(...named("button", t("newGoal.start"))));
    await expect(page.getByRole(...named("heading", "Fox den", { level: 1 }))).toBeVisible();

    await page.goBack();
    const open = page.getByRole(...named("button", t("newGoal.open")));
    await expect(open).toBeVisible();
    await expect(page.getByRole(...named("dialog", t("newGoal.title")))).toHaveCount(0);
    await click(open);
    await expect(page.getByRole(...named("textbox", t("newGoal.nameLabel")))).toHaveValue("");
    await expect(page.getByRole(...named("textbox", t("goalWhy.label")))).toHaveValue("");
  });
});

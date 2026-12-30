import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, fill, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

test.describe("starting a grimoire", () => {
  test("focuses New passage on its page, and not when the page loads again", async ({
    account,
    page,
  }) => {
    await logIn(page, account, "/grimoires");
    await click(page.getByRole(...named("button", t("newGrimoire.open"))));
    const dialog = page.getByRole(...named("dialog", t("newGrimoire.title")));
    await fill(dialog.getByRole(...named("textbox", t("newGrimoire.nameLabel"))), "Fox den");
    await click(dialog.getByRole(...named("button", t("newGrimoire.start"))));
    await expect(page.getByRole(...named("heading", "Fox den", { level: 1 }))).toBeVisible();
    const newPassage = page.getByRole(
      ...named("button", t("grimoireOverview.allPassages.newPassage")),
    );
    await expect(newPassage).toBeFocused();

    await open(page, new URL(page.url()).pathname);
    await expect(newPassage).toBeVisible();
    await expect(newPassage).not.toBeFocused();
  });

  test("leaves the dialog closed for someone who goes back", async ({ account, page }) => {
    await logIn(page, account, "/grimoires");
    const start = page.getByRole(...named("button", t("newGrimoire.open")));
    await click(start);
    const dialog = page.getByRole(...named("dialog", t("newGrimoire.title")));
    await fill(dialog.getByRole(...named("textbox", t("newGrimoire.nameLabel"))), "Fox den");
    await click(dialog.getByRole(...named("button", t("newGrimoire.start"))));
    await expect(page.getByRole(...named("heading", "Fox den", { level: 1 }))).toBeVisible();

    await page.goBack();
    await expect(start).toBeVisible();
    await expect(dialog).toBeHidden();
  });
});

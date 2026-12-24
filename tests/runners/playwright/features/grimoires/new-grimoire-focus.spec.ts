import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  fill,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";

test.describe("starting a grimoire", () => {
  test("focuses New passage on its page, and not when the page loads again", async ({
    account,
    page,
  }) => {
    await logIn(page, account, "/grimoires");
    await click(page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)));
    const dialog = page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
    await fill(
      dialog.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel)),
      "Fox den",
    );
    await click(dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)));
    await expect(
      page.getByRole(...named("heading", "Fox den", { level: 1 })),
    ).toBeVisible();
    const newPassage = page.getByRole(
      ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
    );
    await expect(newPassage).toBeFocused();

    await open(page, new URL(page.url()).pathname);
    await expect(newPassage).toBeVisible();
    await expect(newPassage).not.toBeFocused();
  });
});

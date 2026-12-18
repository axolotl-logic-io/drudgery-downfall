// Issue #1320's scenarios, one test each, through the built site: Quick
// Add's saved status uses the bottom notification and moves nothing. In
// each, the user's Active quest "Life" has its task list "Tasks", and the
// user has opened Quick Add on Life's page, where Life and Tasks are chosen.

import { expect, type Locator, type Page } from "@playwright/test";
import type { User } from "@/server/writes/accounts/users-store.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { boxOf, click, reduceMotion } from "../support/stable/playwright.ts";
import { ownLife } from "./life-test-kit.ts";

async function lifeOf(user: User): Promise<GrimoireId> {
  await ensureLife(user.id);
  return (await ownLife(user.id)).id;
}

// Opens Quick Add on the quest's page and returns its dialog.
async function openQuickAdd(
  page: Page,
  user: User,
  questId: GrimoireId,
): Promise<Locator> {
  await logIn(page, user, `/grimoires/${questId}`);
  return quickAdd.open(page);
}

test.describe("use_case_quick_add", () => {
  test("the status can be dismissed without closing Quick Add", async ({
    account,
    page,
  }) => {
    const dialog = await openQuickAdd(page, account, await lifeOf(account));

    await quickAdd.add(dialog, "Buy milk");

    const status = dialog.getByRole("status");
    await expect(status).toHaveText(
      QUICK_ADD_COPY.savedToPassage("Life", "Tasks"),
    );
    await click(
      dialog.getByRole(...named("button", SITE_COPY.closeNotification)),
    );
    await expect(status).toHaveCount(0);
    await expect(dialog).toBeVisible();
  });

  test("the status doesn't move the dialog", async ({ account, page }) => {
    await reduceMotion(page);
    const dialog = await openQuickAdd(page, account, await lifeOf(account));
    const before = await boxOf(dialog);
    const addBefore = await boxOf(quickAdd.submitButton(dialog));

    await quickAdd.add(dialog, "Buy milk");

    await expect(dialog.getByRole("status")).toHaveText(
      QUICK_ADD_COPY.savedToPassage("Life", "Tasks"),
    );
    await expect(quickAdd.submitButton(dialog)).toBeEnabled();
    expect((await boxOf(dialog)).height).toBe(before.height);
    expect(await boxOf(quickAdd.submitButton(dialog))).toStrictEqual(addBefore);
  });

  test("choosing Add date returns to the text with the bottom notification", async ({
    account,
    page,
  }) => {
    const lifeId = await lifeOf(account);
    const dialog = await openQuickAdd(page, account, lifeId);
    await quickAdd.add(dialog, "Dentist", "Prophecies");
    await expect(
      dialog.getByRole(...named("group", DATES_COPY.quickAdd.step)),
    ).toBeVisible();
    await click(dialog.getByRole(...named("button", DATES_COPY.dialog.add)));

    const status = dialog.getByRole("status");
    await expect(status).toHaveText(
      QUICK_ADD_COPY.savedToPassage("Life", "Prophecies"),
    );
    await expect(quickAdd.submitButton(dialog)).toBeVisible();
  });

  test("a screen reader hears the status", async ({ account, page }) => {
    const dialog = await openQuickAdd(page, account, await lifeOf(account));
    const status = dialog.getByRole("status");
    await quickAdd.add(dialog, "Buy milk");

    await expect(status).toHaveText(
      QUICK_ADD_COPY.savedToPassage("Life", "Tasks"),
    );
    await expect(status).toHaveAttribute("aria-live", "polite");
  });
});

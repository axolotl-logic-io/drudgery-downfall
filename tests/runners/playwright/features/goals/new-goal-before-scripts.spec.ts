import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, open as openPage } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { NEW_GOAL_PATH } from "@/shared/constants/routes.ts";

const SCRIPT_CHUNK = /\/_next\/static\/chunks\/[^?]+\.js(?:\?|$)/u;

test.describe("the New goal page while its scripts load", () => {
  test("the form answers the first click after its scripts arrive", async ({
    account,
    holdRequests,
    page,
  }) => {
    await addSession(page, account);
    const releaseScripts = await holdRequests(SCRIPT_CHUNK);
    await openPage(page, NEW_GOAL_PATH, {
      waitUntil: "commit",
      state: "server",
    });
    const start = page.getByRole(...named("button", t("newGoal.start")));
    await expect(start).toBeDisabled();

    const started = click(start);
    releaseScripts();
    await started;
    await expect(page.getByRole(...named("textbox", t("newGoal.nameLabel")))).toBeFocused();
  });
});

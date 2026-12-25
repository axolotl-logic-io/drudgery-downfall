import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  open as openPage,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";

const SCRIPT_CHUNK = /\/_next\/static\/chunks\/[^?]+\.js(?:\?|$)/u;

test.describe("the Grimoires page while its scripts load", () => {
  test("the New grimoire dialog opens on the first click after its scripts arrive", async ({
    account,
    holdRequests,
    page,
  }) => {
    await addSession(page, account);
    const releaseScripts = await holdRequests(SCRIPT_CHUNK);
    await openPage(page, GRIMOIRES_PATH, {
      waitUntil: "commit",
      state: "server",
    });
    const open = page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
    await expect(open).toBeDisabled();

    const opened = click(open);
    releaseScripts();
    await opened;
    await expect(
      page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title)),
    ).toBeVisible();
  });
});

// A page shows its server's HTML before its scripts arrive. Hold the
// scripts to check what the user can read or do in that window.

import { expect } from "@playwright/test";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { addSession } from "../support/playwright/log-in.ts";
import { test } from "../support/playwright/request-fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, open as openPage } from "../support/stable/playwright.ts";

// The site's scripts, but not its stylesheets, which hold the page's own
// inline scripts back.
const SCRIPT_CHUNK = /\/_next\/static\/chunks\/[^?]+\.js(?:\?|$)/u;

test.describe("the Grimoires page while its scripts load", () => {
  test("the New grimoire dialog opens on the first click after its scripts arrive", {
    tag: "@feedback-recovery",
  }, async ({ account, holdRequests, page }) => {
    await addSession(page, account);
    // Routing turns off the browser's cache, so the page asks for every
    // script again. The held scripts hold the load event too.
    const releaseScripts = await holdRequests(SCRIPT_CHUNK);
    await openPage(page, GRIMOIRES_PATH, {
      waitUntil: "commit",
      state: "server",
    });
    const open = page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
    await expect(open).toBeDisabled();

    const opened = click(open, { state: "server" });
    releaseScripts();
    await opened;
    await expect(
      page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title)),
    ).toBeVisible();
  });
});

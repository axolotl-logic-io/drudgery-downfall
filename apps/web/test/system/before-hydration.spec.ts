// A page shows its server's HTML before its scripts arrive. Hold the
// scripts to check what the user can read or do in that window.

import { expect } from "@playwright/test";
import { GRIMOIRES_PATH } from "@/shared/domain/routes.ts";
import { NEW_GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { addSession } from "../support/playwright/log-in.ts";
import { test } from "../support/playwright/request-fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, open as openPage } from "../support/stable/playwright.ts";

// The site's scripts, but not its stylesheets, which hold the page's own
// inline scripts back.
const SCRIPT_CHUNK = /\/_next\/static\/chunks\/[^?]+\.js(?:\?|$)/u;

test.describe("use_case_new_grimoire", () => {
  test("the New grimoire dialog opens on the first click after Life is prepared", {
    tag: ["@feedback-recovery", "@cross-browser"],
  }, async ({ account, holdRequests, page }) => {
    await addSession(page, account);
    // Routing turns off the browser's cache, so the page asks for every
    // script again. The held scripts hold the load event too.
    const scripts = await holdRequests(SCRIPT_CHUNK);
    const life = await holdRequests(
      GRIMOIRES_PATH,
      (request) => request.method() === "POST",
    );
    await openPage(page, GRIMOIRES_PATH, {
      waitUntil: "commit",
      state: "server",
    });
    const open = page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
    await expect(open).toBeDisabled();

    scripts.release();
    await life.requested;
    await expect(open).toBeDisabled();

    const opened = click(open, { state: "server" });
    life.release();
    await opened;
    await expect(
      page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title)),
    ).toBeVisible();
  });
});

// Every page at a phone's width, with one-word names as long as the site
// allows: nothing scrolls sideways, every control is large enough to touch,
// a row of tabs stays one row, and the page shows one first-level heading. The
// page each test ends on is checked as every test's is (usePhoneWidth in
// fixtures.ts).
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { grimoirePanel } from "#tests/runners/playwright/shared/parts/grimoire-panel/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import { phoneFaultsOf } from "#tests/runners/playwright/shared/phone-width-test-kit.ts";
import { newSignInLink } from "#tests/runners/playwright/shared/sign-in-pages-test-kit.ts";
import {
  click,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { addInvitee } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { PAGES, type PageRow } from "./every-page-test-kit.ts";
import {
  LONGEST_NAMES,
  type SeededSite,
  seedSite,
} from "./seeded-site-test-kit.ts";

const ROWS = Object.values(PAGES).flat();

// The first-level headings that the page displays. A dialog that opens with its
// page, such as the Zotero settings, hides the heading from screen readers only.
// After a redirect in the browser, the first address's header stays in the
// document, but isn't displayed.
function pageHeading(page: Page): Locator {
  return page
    .getByRole("heading", { level: 1, includeHidden: true })
    .filter({ visible: true });
}

// Opens each row's address in turn, and answers what is wrong with it on a
// phone.
async function phoneFaultsAt(
  page: Page,
  site: SeededSite,
  rows: readonly PageRow[],
): Promise<string[]> {
  const faults = await Array.fromAsync(rows, ({ name, path }) =>
    test.step(name, async () => {
      await open(page, path(site));
      await expect(pageHeading(page)).toHaveCount(1);
      return await phoneFaultsOf(page);
    }),
  );
  return faults.flat();
}

test.describe("on a phone 320 px wide", () => {
  test.use({ viewport: NARROWEST_VIEWPORT, hasTouch: true });

  test("every page fits a signed-in user's longest names", async ({
    account,
    page,
  }) => {
    const site = await seedSite(account, LONGEST_NAMES);
    await addInvitee(account, site.grimoire, await testUser());
    await addSession(page, account);

    const rows = ROWS.filter((row) => row.isSignedOut !== true);
    expect(await phoneFaultsAt(page, site, rows)).toStrictEqual([]);
  });

  test("every page fits a signed-out visitor", async ({ account, page }) => {
    const site = await seedSite(account, LONGEST_NAMES);
    const rows = ROWS.filter((row) => row.isSignedOut === true);

    expect(await phoneFaultsAt(page, site, rows)).toStrictEqual([]);
    await test.step("a sign-in link that works", async () => {
      await open(page, await newSignInLink(page, account.email));
      await expect(pageHeading(page)).toHaveCount(1);
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });
  });

  test("what a grimoire's pages open fits", async ({ account, page }) => {
    const { grimoire, essay } = await seedSite(account, LONGEST_NAMES);
    await addSession(page, account);

    await test.step("the New grimoire dialog", async () => {
      await open(page, "/grimoires");
      await click(page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)));
      await expect(
        page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title)),
      ).toBeVisible();
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });

    await test.step("the grimoire's settings", async () => {
      await open(page, grimoirePath(grimoire));
      await click(page.getByRole(...named("button", GRIMOIRE_COPY.settings)));
      await expect(
        page.getByRole(...named("textbox", GRIMOIRE_COPY.nameLabel)),
      ).toBeVisible();
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });

    await test.step("the panel, with a running timer", async () => {
      await open(page, grimoirePath(grimoire));
      await grimoirePanel.open(page);
      await expect(
        page.getByRole(...named("button", TIMER_COPY.startAgain)),
      ).toBeVisible();
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });

    await test.step("an essay's panel, with its tabs", async () => {
      await open(page, grimoirePath(grimoire, essay));
      await grimoirePanel.open(page);
      await grimoirePanel.show(page, "essay");
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });
  });

  test("the Timer's OBS URL dialog fits", async ({ account, page }) => {
    await seedSite(account, LONGEST_NAMES);
    await addSession(page, account);
    await open(page, "/timer");
    const panel = await timerPanel.open(page);
    await click(panel.getByRole(...named("button", TIMER_COPY.copyObsUrl)));

    await expect(
      page.getByRole(...named("dialog", TIMER_COPY.copyObsUrl)),
    ).toBeVisible();
    expect(await phoneFaultsOf(page)).toStrictEqual([]);
  });
});

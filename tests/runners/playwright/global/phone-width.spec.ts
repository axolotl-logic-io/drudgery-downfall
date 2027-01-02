import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { essayPanel } from "#tests/runners/playwright/shared/parts/essay-panel/playwright.ts";
import { fightPanel } from "#tests/runners/playwright/shared/parts/fight-panel/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import { phoneFaultsOf } from "#tests/runners/playwright/shared/phone-width-test-kit.ts";
import { newSignInLink } from "#tests/runners/playwright/shared/sign-in-pages-test-kit.ts";
import { click, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { addInvitee } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { DEFAULT_DURATIONS } from "@/shared/constants/timer.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { PAGES, type PageRow } from "./every-page-test-kit.ts";
import { LONGEST_NAMES, type SeededSite, seedSite } from "./seeded-site-test-kit.ts";

const ROWS = Object.values(PAGES).flat();

function pageHeading(page: Page): Locator {
  return page.getByRole("heading", { level: 1, includeHidden: true }).filter({ visible: true });
}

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

  test("every page fits a signed-in user's longest names", async ({ account, page }) => {
    const site = await seedSite(account, LONGEST_NAMES);
    await addInvitee(account, site.goal, await testUser());
    await addSession(page, account);

    const rows = ROWS.filter((row) => row.isSignedOut !== true && row.isResting !== true);
    expect(await phoneFaultsAt(page, site, rows)).toStrictEqual([]);
  });

  test("every page that leads to a fight fits", async ({ account, page }) => {
    const site = await seedSite(account, LONGEST_NAMES);
    await addSession(page, site.resting);
    const rows = ROWS.filter((row) => row.isResting === true);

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

  test("what a goal's pages open fits", async ({ account, page }) => {
    const { goal, essay } = await seedSite(account, LONGEST_NAMES);
    await addSession(page, account);

    await test.step("the goal's settings", async () => {
      await open(page, goalPath(goal));
      await click(page.getByRole(...named("button", t("goal.settings"))));
      await expect(page.getByRole(...named("textbox", t("goal.nameLabel")))).toBeVisible();
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });

    await test.step("the Timer panel, with a live fight's timer", async () => {
      await open(page, goalPath(goal));
      await timerPanel.open(page);
      await expect(page.getByText(t("timer.followsFight"))).toBeVisible();
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });

    await test.step("an essay's panel, with its tabs", async () => {
      await open(page, goalPath(goal, essay));
      await essayPanel.open(page);
      await essayPanel.show(page, "essay");
      expect(await phoneFaultsOf(page)).toStrictEqual([]);
    });
  });

  test("both tabs of a fight's panel fit its host's phone", async ({ account, page }) => {
    await seedSite(account, LONGEST_NAMES);
    await addSession(page, account);
    await open(page, "/fight");
    const panel = await fightPanel.open(page);
    await expect(panel.getByText(t("skirmish.choosePerson"))).toBeVisible();
    expect(await phoneFaultsOf(page)).toStrictEqual([]);

    await fightPanel.show(panel, "timer");

    await expect(panel.getByText(t("timer.followsFight"))).toBeVisible();
    expect(await phoneFaultsOf(page)).toStrictEqual([]);
  });

  test("the Timer panel fits, with a running timer", async ({ account, page }) => {
    await startCurrentTimer(account.id, DEFAULT_DURATIONS);
    await addSession(page, account);
    await open(page, "/");
    await timerPanel.open(page);

    await expect(page.getByRole(...named("button", t("timer.startAgain")))).toBeVisible();
    expect(await phoneFaultsOf(page)).toStrictEqual([]);
  });

  test("the Timer's OBS URL dialog fits", async ({ account, page }) => {
    await seedSite(account, LONGEST_NAMES);
    await addSession(page, account);
    await open(page, "/timer");
    const panel = await timerPanel.open(page);
    await click(panel.getByRole(...named("button", t("timer.copyObsUrl"))));

    await expect(page.getByRole(...named("dialog", t("timer.copyObsUrl")))).toBeVisible();
    expect(await phoneFaultsOf(page)).toStrictEqual([]);
  });
});

import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
// The page header across client navigation in the built site, where the
// App Router keeps a page the user left mounted but hidden.

import { expect, type Locator, type Page } from "@playwright/test";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { readTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { activeTimer } from "@/shared/domain/timer/sprints.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/shared/presentation/copy/grimoires.ts";
import { SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  boxOf,
  click,
  open,
  revisit,
  select,
  whenHydrated,
} from "../support/stable/playwright.ts";

import { requireTestCondition } from "../support/test-condition.ts";

// Wide enough that a quest's panel docks beside the page.
const WIDE_SCREEN = { width: 1280, height: 720 };

function newGrimoire(page: Page): Locator {
  return page
    .getByRole("main")
    .getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
}

// How far New quest sits from the page's right edge, in CSS pixels.
async function roomAfterNewGrimoire(page: Page): Promise<number> {
  const main = await boxOf(page.getByRole("main"));
  const button = await boxOf(newGrimoire(page));
  return main.x + main.width - (button.x + button.width);
}

// Opens Quests from the trail band or the site panel's link.
async function openGrimoires(page: Page): Promise<void> {
  await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
  await whenHydrated(newGrimoire(page));
}

// Opens the quest from Quests and waits for its page to be interactive.
async function openGrimoire(page: Page, name: string): Promise<void> {
  await click(page.getByRole(...named("link", name)));
  await whenHydrated(
    page.getByRole(...named("button", GRIMOIRE_COPY.settings)),
  );
}

test.describe("use_case_view_library", () => {
  test("keeps Home narrower across navigation to the Library and back", {
    tag: "@visual-pointer",
  }, async ({ account, page }) => {
    await page.setViewportSize(WIDE_SCREEN);
    await logIn(page, account);
    const places = page
      .getByRole("main")
      .getByRole(...named("navigation", SITE_PANEL_COPY.placesLabel));
    const pinned = page.getByRole(...named("region", LIBRARY_COPY.pinned));
    const homeContentWidth = 720;
    const libraryContentWidth = 976;

    expect((await boxOf(places)).width).toBe(homeContentWidth);

    await openGrimoires(page);
    expect((await boxOf(pinned)).width).toBe(libraryContentWidth);

    await revisit(page, "back");
    expect((await boxOf(places)).width).toBe(homeContentWidth);
  });
});

test.describe("use_case_new_grimoire", () => {
  test("keeps New quest in place in the Library after leaving a quest with its panel docked", {
    tag: "@visual-pointer",
  }, async ({ account, page, testData }) => {
    await page.setViewportSize(WIDE_SCREEN);
    await testData.quest("Garden");
    await logIn(page, account);
    await openGrimoires(page);
    const room = await roomAfterNewGrimoire(page);
    await openGrimoire(page, "Garden");
    await grimoirePanel.open(page);

    await openGrimoires(page);

    expect(await roomAfterNewGrimoire(page)).toBe(room);
  });

  test("the Timer panel opens after leaving a quest and the quest panel opens after Back", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    await page.setViewportSize(WIDE_SCREEN);
    await testData.quest("Garden");
    await logIn(page, account);
    await openGrimoires(page);
    const room = await roomAfterNewGrimoire(page);
    await openGrimoire(page, "Garden");
    await grimoirePanel.open(page);
    await grimoirePanel.close(page);
    await expect(grimoirePanel.trigger(page.getByRole("banner"))).toBeVisible();

    await openGrimoires(page);
    expect(await roomAfterNewGrimoire(page)).toBe(room);
    await expect(grimoirePanel.trigger(page.getByRole("banner"))).toHaveCount(
      0,
    );
    await click(page.getByRole(...named("button", TIMER_COPY.openPanel)));
    const timer = page.getByRole(...named("dialog", TIMER_COPY.panelLabel));
    await expect(timer).toBeVisible();
    await click(timer.getByRole(...named("button", TIMER_COPY.closePanel)));

    await revisit(page, "back");
    await grimoirePanel.open(page);
    await expect(
      page.getByRole(...named("dialog", GRIMOIRE_OVERVIEW_COPY.panel.label)),
    ).toBeVisible();
  });
});

test.describe("use_case_timer_start", () => {
  test("signed-out setup offers sign-in and the global timer opens with preferences", async ({
    page,
  }) => {
    await open(page, "/timer");
    const main = page.getByRole("main");
    const joinGlobal = main.getByRole(
      ...named("button", TIMER_COPY.joinGlobal),
    );
    await whenHydrated(joinGlobal);
    await expect(
      main.getByRole(...named("link", TIMER_COPY.signInToStart)),
    ).toHaveAttribute("href", "/login?next=/timer/setup");
    await expect(timerPreferences.trigger(page)).toHaveCount(0);
    await expect(
      page.getByRole(...named("button", TIMER_COPY.openPanel)),
    ).toBeVisible();

    await click(joinGlobal);
    await expect(timerPreferences.trigger(page)).toBeVisible();
  });
});

test.describe("use_case_timer_join_link", () => {
  test("closing preferences opened by a Timer link keeps its theme", async ({
    page,
  }) => {
    const timer = "/timer/50/10/0?theme=ivory-vellum";
    await open(page, `${timer}&preferences=open`);
    const panel = page.getByRole(...named("dialog", TIMER_COPY.preferences));
    await expect(panel).toBeVisible();

    await click(
      panel.getByRole(...named("button", TIMER_COPY.closePreferences)),
    );

    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(timer);
  });

  test("the Focus Timer hides the site header and trail, and the plain Timer shows them", async ({
    page,
  }) => {
    const timer = "/timer/50/10/0";
    await open(page, `${timer}?mode=focus`);
    await expect(page.getByRole("main").getByRole("timer")).toBeVisible();
    await expect(page.getByRole("banner")).toBeHidden();

    await open(page, timer);
    await expect(page.getByRole("banner")).toBeVisible();
  });
});

test.describe("use_case_current_timer", () => {
  test("a quest, the right panel on Home, and an open Focus URL use the account timer", async ({
    account,
    page,
    newDevice,
    testData,
  }) => {
    await page.setViewportSize(WIDE_SCREEN);
    const quest = await testData.quest("Garden");
    const focus = await (await newDevice()).newPage();
    const focusLink = `${sharedTimerPath(account.id)}?mode=focus`;
    await logIn(focus, account, focusLink);
    const focusPanel = focus.getByRole(
      ...named("dialog", TIMER_COPY.panelLabel),
    );
    await expect(focusPanel).toBeHidden();

    await logIn(page, account, `/grimoires/${quest.id}`);
    const panel = page.getByRole(
      ...named("dialog", GRIMOIRE_OVERVIEW_COPY.panel.label),
    );
    await expect(panel).toBeHidden();
    await grimoirePanel.open(page);
    await expect(panel.getByRole("tablist")).toHaveCount(0);
    const work = panel.getByRole(...named("combobox", TIMER_COPY.workLabel));
    await select(work, { label: "25 minutes" });
    await click(panel.getByRole(...named("button", TIMER_COPY.start)));
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.startAgain)),
    ).toBeVisible();

    const { history } = await readTimer(getDb(), account.id);
    const schedule = activeTimer(history);
    requireTestCondition(schedule !== undefined, "The timer was not saved");
    await focus.bringToFront();
    await focus.clock.setFixedTime(schedule.startMs);
    await focus.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await click(focus.getByRole(...named("button", TIMER_COPY.openPanel)));
    await expect(
      focusPanel.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue("25 minutes");
    await click(
      focusPanel.getByRole(...named("button", TIMER_COPY.closePanel)),
    );
    await expect(focus.getByRole("main").getByRole("timer")).toHaveText(
      "25:00",
    );
    await expect(focus).toHaveURL(focusLink);

    await open(page, "/");
    const homePanel = page.getByRole(...named("dialog", TIMER_COPY.panelLabel));
    await expect(homePanel).toBeHidden();
    await click(page.getByRole(...named("button", TIMER_COPY.openPanel)));
    await expect(homePanel.getByRole("tablist")).toHaveCount(0);
    await expect(
      homePanel.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue("25 minutes");
  });
});

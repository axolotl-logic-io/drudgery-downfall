import { LIBRARY_COPY } from "@/ui/copy/library.ts";
// The page header across client navigation in the built site, where the
// App Router keeps a page the user left mounted but hidden.

import {
  expect,
  type Locator,
  type Page,
  type ViewportSize,
} from "@playwright/test";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";
import { NEW_QUEST_COPY, QUEST_COPY } from "@/ui/copy/quests.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";
import { questPanel } from "../support/parts/quest-panel/playwright.ts";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import {
  boxOf,
  click,
  open,
  revisit,
  select,
  whenHydrated,
} from "../support/stable/playwright.ts";

// Wide enough that a quest's panel docks beside the page.
const WIDE_SCREEN = { width: 1280, height: 720 };
const ACCOUNT_TIMER_LINK = /^\/timer\/25\/10\/\d+\?preferences=open$/u;
const TIMER_WITH_PREFERENCES = /\/timer\/50\/10\/0\?preferences=open$/u;
const TIMER_HEADER_VIEWPORTS: readonly {
  readonly name: string;
  readonly viewport: ViewportSize;
  readonly modal: boolean;
}[] = [
  { name: "dock", viewport: WIDE_SCREEN, modal: false },
  { name: "drawer", viewport: { width: 320, height: 568 }, modal: true },
];

function newQuest(page: Page): Locator {
  return page
    .getByRole("main")
    .getByRole(...named("button", NEW_QUEST_COPY.open));
}

// How far New quest sits from the page's right edge, in CSS pixels.
async function roomAfterNewQuest(page: Page): Promise<number> {
  const main = await boxOf(page.getByRole("main"));
  const button = await boxOf(newQuest(page));
  return main.x + main.width - (button.x + button.width);
}

// Opens Quests from the trail band or the site panel's link.
async function openQuests(page: Page): Promise<void> {
  await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
  await whenHydrated(newQuest(page));
}

// Opens the quest from Quests and waits for its page to be interactive.
async function openQuest(page: Page, name: string): Promise<void> {
  await click(page.getByRole(...named("link", name)));
  await whenHydrated(page.getByRole(...named("button", QUEST_COPY.settings)));
}

test.describe("use_case_new_quest", () => {
  test("keeps New quest in place in the Library after leaving a quest with its panel docked", {
    tag: "@visual-pointer",
  }, async ({ account, page, testData }) => {
    await page.setViewportSize(WIDE_SCREEN);
    await testData.quest("Garden");
    await logIn(page, account);
    await openQuests(page);
    const room = await roomAfterNewQuest(page);
    await openQuest(page, "Garden");
    await questPanel.open(page);

    await openQuests(page);

    expect(await roomAfterNewQuest(page)).toBe(room);
  });

  test("the Timer panel opens after leaving a quest and the quest panel opens after Back", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    await page.setViewportSize(WIDE_SCREEN);
    await testData.quest("Garden");
    await logIn(page, account);
    await openQuests(page);
    const room = await roomAfterNewQuest(page);
    await openQuest(page, "Garden");
    await questPanel.open(page);
    await questPanel.close(page);
    await expect(questPanel.trigger(page.getByRole("banner"))).toBeVisible();

    await openQuests(page);
    expect(await roomAfterNewQuest(page)).toBe(room);
    await expect(questPanel.trigger(page.getByRole("banner"))).toHaveCount(0);
    await click(page.getByRole(...named("button", TIMER_COPY.openPanel)));
    const timer = page.getByRole(...named("dialog", TIMER_COPY.panelLabel));
    await expect(timer).toBeVisible();
    await click(timer.getByRole(...named("button", TIMER_COPY.closePanel)));

    await revisit(page, "back");
    await questPanel.open(page);
    await expect(
      page.getByRole(...named("dialog", QUEST_OVERVIEW_COPY.panel.label)),
    ).toBeVisible();
  });
});

test.describe("use_case_timer_start", () => {
  test("setup has no Timer preferences, and the timer that Start opens has them", async ({
    page,
  }) => {
    await open(page, "/timer");
    const start = page
      .getByRole("main")
      .getByRole(...named("button", TIMER_COPY.start));
    await whenHydrated(start);
    await expect(timerPreferences.trigger(page)).toHaveCount(0);
    await expect(
      page.getByRole(...named("button", TIMER_COPY.openPanel)),
    ).toBeVisible();

    await click(start);
    await expect(timerPreferences.trigger(page)).toBeVisible();
  });
});

test.describe("use_case_timer_header", () => {
  for (const { name, viewport, modal } of TIMER_HEADER_VIEWPORTS) {
    test(`the header timer opens Timer preferences as a ${name}`, {
      tag: ["@navigation-context", "@webkit"],
    }, async ({ account, page }) => {
      await page.setViewportSize(viewport);
      await logIn(page, account, "/timer/setup");
      await click(page.getByRole(...named("button", TIMER_COPY.joinGlobal)));
      await expect(page).toHaveURL("/timer");
      await expect(page.getByRole("main").getByRole("timer")).toBeVisible();
      await open(page, "/");
      const headerTimer = page
        .getByRole("banner")
        .getByRole(...named("link", containing(TIMER_COPY.headerLabel)));
      const preferences = page.getByRole(
        ...named("dialog", TIMER_COPY.preferences),
      );

      await click(headerTimer);

      await expect(page).toHaveURL(TIMER_WITH_PREFERENCES);
      await expect(preferences).toBeVisible();
      await expect(headerTimer).toHaveCount(0);
      expect(
        await preferences.evaluate((panel) => panel.matches(":modal")),
      ).toBe(modal);

      await click(
        preferences.getByRole(...named("button", TIMER_COPY.closePreferences)),
      );
      await expect(preferences).toBeHidden();
      await expect(page).toHaveURL("/timer/50/10/0");
      await expect(page.getByRole("main").getByRole("timer")).toBeVisible();
      await expect(headerTimer).toHaveCount(0);
    });
  }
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
    const focusLink = "/timer/50/10/0?mode=focus";
    await logIn(focus, account, focusLink);
    const focusPanel = focus.getByRole(
      ...named("dialog", TIMER_COPY.panelLabel),
    );
    await expect(focusPanel).toBeHidden();

    await logIn(page, account, `/quests/${quest.id}`);
    const panel = page.getByRole(
      ...named("dialog", QUEST_OVERVIEW_COPY.panel.label),
    );
    await expect(panel).toBeHidden();
    await questPanel.open(page);
    await expect(panel.getByRole("tablist")).toHaveCount(0);
    const work = panel.getByRole(...named("combobox", TIMER_COPY.workLabel));
    await select(work, { label: "25 minutes" });
    await click(panel.getByRole(...named("button", TIMER_COPY.start)));
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.startAgain)),
    ).toBeVisible();

    await click(focus.getByRole(...named("button", TIMER_COPY.openPanel)));
    await expect(
      focusPanel.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue("25 minutes");
    const current = page.getByRole(
      ...named("link", containing(TIMER_COPY.headerLabel)),
    );
    await expect(current).toHaveAttribute("href", ACCOUNT_TIMER_LINK);
    const startMs = await current.evaluate((link) =>
      Number(
        new URL(link.getAttribute("href") ?? "", location.origin).pathname
          .split("/")
          .at(-1),
      ),
    );
    expect(startMs).toBeGreaterThan(0);
    await focus.bringToFront();
    await focus.clock.setFixedTime(startMs);
    await focus.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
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

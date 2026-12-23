// The page header across client navigation in the built site, where the
// App Router keeps a page the user left mounted but hidden.

import { expect } from "@playwright/test";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import { activeTimer } from "@/util/features/timer/sprints.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { timerPanel } from "../support/parts/timer-panel/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open, select } from "../support/stable/playwright.ts";

import { requireTestCondition } from "../support/test-condition.ts";

// Wide enough that a grimoire's panel docks beside the page.
const WIDE_SCREEN = { width: 1280, height: 720 };

test.describe("the account's current timer", () => {
  test("a timer started in a grimoire's panel shows at an open Focus URL and in the Timer panel on Home", async ({
    account,
    page,
    newDevice,
    testData,
  }) => {
    await page.setViewportSize(WIDE_SCREEN);
    const grimoire = await testData.grimoire("Garden");
    const focus = await (await newDevice()).newPage();
    const focusLink = `${sharedTimerPath(account.id)}?mode=focus`;
    await logIn(focus, account, focusLink);
    const focusPanel = timerPanel.dialog(focus);
    await expect(focusPanel).toBeHidden();

    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const panel = grimoirePanel.dialog(page);
    await expect(panel).toBeHidden();
    await grimoirePanel.open(page);
    await expect(panel.getByRole("tablist")).toHaveCount(0);
    const work = panel.getByRole(...named("combobox", TIMER_COPY.workLabel));
    await select(work, { label: "25 minutes" });
    await click(panel.getByRole(...named("button", TIMER_COPY.start)));
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.startAgain)),
    ).toBeVisible();

    const { history } = await readCurrentTimer(account.id);
    const schedule = activeTimer(history);
    requireTestCondition(schedule !== undefined, "The timer was not saved");
    await focus.bringToFront();
    await focus.clock.setFixedTime(schedule.startMs);
    await focus.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await timerPanel.open(focus);
    await expect(
      focusPanel.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue("25");
    await click(
      focusPanel.getByRole(...named("button", TIMER_COPY.closePanel)),
    );
    await expect(focus.getByRole("main").getByRole("timer")).toHaveText(
      "25:00",
    );
    await expect(focus).toHaveURL(focusLink);

    await open(page, "/");
    const homePanel = timerPanel.dialog(page);
    await expect(homePanel).toBeHidden();
    await timerPanel.open(page);
    await expect(homePanel.getByRole("tablist")).toHaveCount(0);
    await expect(
      homePanel.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue("25");
  });
});

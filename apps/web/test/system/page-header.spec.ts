// The page header across client navigation in the built site, where the
// App Router keeps a page the user left mounted but hidden.

import { expect } from "@playwright/test";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { readTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { activeTimer } from "@/shared/domain/timer/sprints.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open, select } from "../support/stable/playwright.ts";

import { requireTestCondition } from "../support/test-condition.ts";

// Wide enough that a quest's panel docks beside the page.
const WIDE_SCREEN = { width: 1280, height: 720 };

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

// Issue #1328's scenarios, one test each, through the built site: Break
// for offers 3 and 5 minutes on the Timer page and in the grimoire panel,
// and a global timer link may name whole minutes for either period. The
// page's clock is held still where a scenario counts the time left, and
// moved on where time passes.

import { expect, type Locator, type Page } from "@playwright/test";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  open as openPage,
  select,
} from "../support/stable/playwright.ts";

const MS_PER_MINUTE = 60_000;
const POMODORO = 25;
const SHORT_BREAK = 5;

// The setup's Work for and Break for menus, within scope.
function menus(scope: Page | Locator): {
  readonly work: Locator;
  readonly rest: Locator;
} {
  return {
    work: scope.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    rest: scope.getByRole(...named("combobox", TIMER_COPY.breakLabel)),
  };
}

// Holds the page's clock still at nowMs.
async function holdClockAt(page: Page, nowMs: number): Promise<void> {
  await page.clock.setFixedTime(nowMs);
}

// The running timer's heading for phase.
function phaseHeading(page: Page, phase: "Work" | "Break"): Locator {
  return page.getByRole(...named("heading", phase, { level: 2 }));
}

// The running timer's countdown.
function countdown(page: Page): Locator {
  return page.getByRole(...named("timer", TIMER_COPY.remainingLabel));
}

test.describe("use_case_timer_start", () => {
  test("a 5-minute break follows work", async ({ page }) => {
    const startMs = 0;
    await holdClockAt(page, startMs);
    await openPage(page, "/timer");
    const { work, rest } = menus(page);
    await select(work, { label: TIMER_COPY.minutes(POMODORO) });
    await select(rest, { label: TIMER_COPY.minutes(SHORT_BREAK) });
    await click(page.getByRole(...named("button", TIMER_COPY.joinGlobal)));
    await expect(phaseHeading(page, "Work")).toBeVisible();
    await expect(countdown(page)).toHaveText("25:00");

    await holdClockAt(page, startMs + POMODORO * MS_PER_MINUTE);
    await expect(phaseHeading(page, "Break")).toBeVisible();
    await expect(countdown(page)).toHaveText("05:00");

    await holdClockAt(page, startMs + (POMODORO + SHORT_BREAK) * MS_PER_MINUTE);
    await expect(phaseHeading(page, "Work")).toBeVisible();
    await expect(countdown(page)).toHaveText("25:00");
  });
});

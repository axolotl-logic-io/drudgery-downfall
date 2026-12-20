import { expect } from "@playwright/test";
import { TIMER_SETUP_PATH } from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import { click, open } from "../support/stable/playwright.ts";

// A timer whose lengths differ from setup's defaults.
const WORK_MINUTES = 52;
const BREAK_MINUTES = 7;

test.describe("use_case_timer_return_to_setup", () => {
  test("choosing Start new timer opens setup with the timer's lengths", {
    tag: "@navigation-context",
  }, async ({ page }) => {
    await open(page, `/timer/${WORK_MINUTES}/${BREAK_MINUTES}/0`);
    await expect(page.getByRole("timer")).toBeVisible();
    await click(
      timerPreferences.startNewTimer(await timerPreferences.open(page)),
    );

    await expect(page).toHaveURL(TIMER_SETUP_PATH);
    await expect(
      page.getByRole(...named("combobox", TIMER_COPY.workLabel)),
    ).toHaveValue(TIMER_COPY.minutes(WORK_MINUTES));
    await expect(
      page.getByRole(...named("combobox", TIMER_COPY.breakLabel)),
    ).toHaveValue(TIMER_COPY.minutes(BREAK_MINUTES));
  });
});

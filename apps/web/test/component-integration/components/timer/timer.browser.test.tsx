import { chooseOption } from "../../../support/stable/combobox.browser.ts";
// The Timer's setup and a running timer, in Chromium, WebKit and Firefox,
// with a clock the test sets.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { named } from "../../../support/stable/named.ts";
import { pushTimerRoute } from "../../../support/timer/timer-router.ts";
import {
  renderSetup,
  SETUP_TIMER_PATH,
  T,
} from "../../../support/timer/timer-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("../../../support/timer/timer-router.ts"),
);

function workSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.workLabel));
}

function breakSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.breakLabel));
}

describe("Timer", () => {
  beforeEach(() => {
    sessionStorage.clear();
    pushTimerRoute.mockReset();
  });

  describe("use_case_timer_start", () => {
    test("opens a new schedule on Start with the chosen durations and begins with work immediately", async () => {
      const { startTimer } = await renderSetup();

      await expect.element(workSelect()).toHaveValue("50 minutes");
      await expect.element(breakSelect()).toHaveValue("10 minutes");

      await chooseOption(workSelect(), "25 minutes");
      await chooseOption(breakSelect(), "15 minutes");
      await page.getByRole(...named("button", TIMER_COPY.start)).click();

      expect(startTimer).toHaveBeenCalledWith({
        workMinutes: 25,
        breakMinutes: 15,
        startMs: T,
      });
      expect(pushTimerRoute).toHaveBeenCalledWith(SETUP_TIMER_PATH);
    });
  });
});

import { chooseOption } from "../../../support/stable/combobox.browser.ts";
// The Timer panel's controls, in Chromium, WebKit and Firefox, with a clock
// the test sets.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { named } from "../../../support/stable/named.ts";
import {
  PANEL_ACCOUNT,
  renderPanelTimer,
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
  });

  describe("use_case_timer_start", () => {
    test("starts a new schedule on Start with the chosen durations and begins with work immediately", async () => {
      const { startTimer } = await renderPanelTimer();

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
    });
  });

  describe("use_case_timer_copy_url", () => {
    function copyUrl(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("button", TIMER_COPY.copyTimerUrl));
    }

    function ownTimerUrl(): string {
      return new URL(sharedTimerPath(PANEL_ACCOUNT), location.origin).href;
    }

    test("copy URL puts the link to the account's own timer on the clipboard and says so", async () => {
      const write = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockResolvedValue();
      await renderPanelTimer();

      await copyUrl().click();

      expect(write).toHaveBeenCalledWith(ownTimerUrl());
      await expect
        .element(
          page.getByRole("status").filter({ hasText: TIMER_COPY.copied }),
        )
        .toBeVisible();

      write.mockRestore();
    });

    test("copy URL shows the link when the clipboard refuses", async () => {
      const write = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockRejectedValue(new DOMException("Denied", "NotAllowedError"));
      await renderPanelTimer();

      await copyUrl().click();

      await expect
        .element(page.getByText(TIMER_COPY.copyTimerUrlFailed(ownTimerUrl())))
        .toBeVisible();

      write.mockRestore();
    });
  });
});

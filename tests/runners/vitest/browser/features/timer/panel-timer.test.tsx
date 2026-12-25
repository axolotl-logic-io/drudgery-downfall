// The Timer panel's controls, with a clock the test sets.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startCurrentTimerAction } from "@/actions/features/timer/current-timer-actions.ts";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import { PANEL_ACCOUNT, renderPanelTimer, T } from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

function workSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.workLabel));
}

function atStart(): number {
  return T;
}

function breakSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.breakLabel));
}

describe("the Timer panel", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  describe("starting a timer", () => {
    test("starts a new schedule on Start with the chosen durations and begins with work immediately", async () => {
      const { startTimer } = await renderPanelTimer();

      await expect.element(workSelect()).toHaveValue("50");
      await expect.element(breakSelect()).toHaveValue("10");

      await workSelect().selectOptions("25 minutes");
      await breakSelect().selectOptions("15 minutes");
      await page.getByRole(...named("button", TIMER_COPY.start)).click();

      expect(startTimer).toHaveBeenCalledWith({
        workMinutes: 25,
        breakMinutes: 15,
        startMs: T,
      });
    });

    test("keeps Start busy while the timer is being saved", async () => {
      const { startTimer } = await renderPanelTimer();
      const saved = holdAction(vi.mocked(startTimer));
      const start = page.getByRole(...named("button", TIMER_COPY.start));

      await start.click();

      await expect.element(start).toHaveAttribute("aria-busy", "true");
      await expect.element(start).toBeDisabled();

      saved.answer();

      await expect.element(start).toBeEnabled();
    });

    test("says why a timer didn't start", async () => {
      vi.mocked(startCurrentTimerAction).mockResolvedValueOnce({
        kind: "problem",
        text: TIMER_COPY.startFailed,
      });
      await render(
        <NotificationProvider>
          <CurrentTimerProvider account={PANEL_ACCOUNT} initial={EMPTY_TIMER}>
            <PanelTimer clock={atStart} />
          </CurrentTimerProvider>
        </NotificationProvider>,
      );

      await page.getByRole(...named("button", TIMER_COPY.start)).click();

      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(TIMER_COPY.startFailed);
    });
  });

  test("previews the timer in OBS with the minutes of the next phase", async () => {
    await render(
      <NotificationProvider>
        <ObsUrlGenerator
          account={PANEL_ACCOUNT}
          schedule={{ workMinutes: 50, breakMinutes: 10, startMs: T }}
        />
      </NotificationProvider>,
    );

    await page.getByRole(...named("button", TIMER_COPY.copyObsUrl)).click();

    await expect
      .element(
        page
          .getByRole(...named("figure", TIMER_COPY.obsPreview))
          .getByText("Next · Break 10 min"),
      )
      .toBeVisible();
  });

  describe("copying the timer's link", () => {
    function copyUrl(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("button", TIMER_COPY.copyTimerUrl));
    }

    function ownTimerUrl(): string {
      return new URL(sharedTimerPath(PANEL_ACCOUNT), location.origin).href;
    }

    test("puts the link to the account's own timer on the clipboard and says so", async () => {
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

    test("shows the link when the clipboard refuses", async () => {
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

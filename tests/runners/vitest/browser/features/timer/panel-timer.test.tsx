// The Timer panel's controls, with a clock the test sets.

import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { startBrowserTimer } from "@/hooks/features/timer/use-panel-schedule.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import {
  countdown,
  PANEL_ACCOUNT,
  renderPanelTimer,
  T,
} from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

function workSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.workLabel));
}

function atStart(): number {
  return T;
}

const TWENTY_FIVE_FIFTEEN: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 15,
  startMs: T,
};
const RUNNING: CurrentTimer = {
  revision: 4,
  history: [{ schedule: TWENTY_FIVE_FIFTEEN, fromMs: T }],
};

async function renderRunningTimer(): Promise<void> {
  vi.spyOn(Date, "now").mockReturnValue(T);
  vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
  await render(
    <CurrentTimerProvider account={PANEL_ACCOUNT} initial={RUNNING}>
      <PanelTimer clock={atStart} />
    </CurrentTimerProvider>,
  );
}

function stopButton(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", TIMER_COPY.stop));
}

// What the panel offers. Before a start it has no countdown and no Stop.
function panelState(): Record<string, number> {
  return {
    countdowns: countdown().length,
    stops: stopButton().length,
    starts: page.getByRole(...named("button", TIMER_COPY.start)).length,
  };
}

const STOPPED = {
  countdowns: 0,
  stops: 0,
  starts: 1,
};

function breakSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.breakLabel));
}

describe("the Timer panel", () => {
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

  describe("stopping a timer", () => {
    test("has no Stop button before a timer runs", async () => {
      await renderPanelTimer();

      await expect.element(workSelect()).toBeVisible();
      await expect.element(stopButton()).not.toBeInTheDocument();
    });

    test("stops the timer it shows and offers its lengths again", async () => {
      await renderRunningTimer();
      const saved = holdAction(vi.mocked(stopCurrentTimerAction));

      await stopButton().click();

      await expect(saved.called).resolves.toStrictEqual([
        { account: PANEL_ACCOUNT, revision: 4 },
      ]);
      await expect.element(stopButton()).toHaveAttribute("aria-busy", "true");
      await expect
        .element(page.getByRole(...named("button", TIMER_COPY.startAgain)))
        .toBeDisabled();

      saved.answer({
        kind: "saved",
        timer: {
          revision: 5,
          history: [
            { schedule: TWENTY_FIVE_FIFTEEN, fromMs: T, untilMs: T + 1 },
          ],
        },
      });

      await expect.poll(panelState).toStrictEqual(STOPPED);
      await expect.element(workSelect()).toHaveValue("25");
      await expect.element(breakSelect()).toHaveValue("15");
    });

    test("says why a timer didn't stop, and keeps it running", async () => {
      await renderRunningTimer();
      vi.mocked(stopCurrentTimerAction).mockRejectedValueOnce(
        new Error("Offline"),
      );

      await stopButton().click();

      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(TIMER_COPY.stopFailed);
      await expect.element(countdown()).toBeVisible();
      await expect.element(stopButton()).toBeEnabled();
    });

    test("stops a guest's timer", async () => {
      vi.spyOn(Date, "now").mockReturnValue(T);
      startBrowserTimer(TWENTY_FIVE_FIFTEEN);
      await render(<PanelTimer clock={atStart} />);
      await expect.element(countdown()).toBeVisible();

      await stopButton().click();

      await expect.poll(panelState).toStrictEqual(STOPPED);
      await expect.element(workSelect()).toHaveValue("25");
      await expect.element(breakSelect()).toHaveValue("15");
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
    });

    test("shows the link when the clipboard refuses", async () => {
      vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
        new DOMException("Denied", "NotAllowedError"),
      );
      await renderPanelTimer();

      await copyUrl().click();

      await expect
        .element(
          page.getByText(
            `The URL couldn’t be copied. Copy it from here: ${ownTimerUrl()}`,
          ),
        )
        .toBeVisible();
    });
  });
});

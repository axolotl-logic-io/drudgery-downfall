import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import type { CurrentTimer, FightTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { EMPTY_TIMER } from "@/shared/constants/timer.ts";
import { PageHeader } from "@/web/features/site/page-header.tsx";
import { CurrentTimerProvider } from "@/web/features/timer/current-timer-provider.tsx";
import { ObsUrlGenerator } from "@/web/features/timer/obs-url-generator.tsx";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { startBrowserTimer } from "@/web/features/timer/use-panel-schedule.ts";
import { sharedTimerPath } from "@/web/shared/features/timer/shared-timer-path.ts";
import { countdown, PANEL_ACCOUNT, renderPanelTimer, T } from "./timer-test-kit.tsx";

function workSelect(): Locator {
  return page.getByRole(...named("combobox", t("timer.workLabel")));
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

const FIFTY_TEN: TimerSchedule = { workMinutes: 50, breakMinutes: 10, startMs: T };

function runningTimer(fight?: FightTimer): JSX.Element {
  return (
    <CurrentTimerProvider account={PANEL_ACCOUNT} initial={RUNNING} fight={fight}>
      <PanelTimer />
    </CurrentTimerProvider>
  );
}

async function renderRunningTimer(fight?: FightTimer): ReturnType<typeof renderInSite> {
  vi.spyOn(Date, "now").mockReturnValue(T);
  vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
  return await renderInSite(runningTimer(fight));
}

function nextBreak({ breakMinutes }: TimerSchedule): string {
  return t("timer.nextWithMinutes", {
    label: t("timer.next", { phase: t("timer.phases.break") }),
    minutes: breakMinutes,
  });
}

function stopButton(): Locator {
  return page.getByRole(...named("button", t("timer.stop")));
}

function panelState(): Record<string, number> {
  return {
    countdowns: countdown().length,
    stops: stopButton().length,
    starts: page.getByRole(...named("button", t("timer.start"))).length,
  };
}

const STOPPED = {
  countdowns: 0,
  stops: 0,
  starts: 1,
};

function breakSelect(): Locator {
  return page.getByRole(...named("combobox", t("timer.breakLabel")));
}

describe("the Timer panel", () => {
  test("in a goal's header, counts the words written in that goal", async () => {
    vi.spyOn(Date, "now").mockReturnValue(T);
    const readWords = vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
    await renderInSite(
      <CurrentTimerProvider account={PANEL_ACCOUNT} initial={RUNNING}>
        <PageHeader panel={null} goalId={FOX_GOAL.id} />
      </CurrentTimerProvider>,
    );
    await page.getByRole(...named("button", t("timer.openPanel"))).click();

    await expect.poll(() => readWords.mock.lastCall?.[0]).toMatchObject({ goalId: FOX_GOAL.id });
  });

  describe("starting a timer", () => {
    test("starts a new schedule on Start with the chosen durations and begins with work immediately", async () => {
      const { startTimer } = await renderPanelTimer();

      await expect.element(workSelect()).toHaveValue("50");
      await expect.element(breakSelect()).toHaveValue("10");

      await workSelect().selectOptions(t("timer.minutes", { minutes: 25 }));
      await breakSelect().selectOptions(t("timer.minutes", { minutes: 15 }));
      await page.getByRole(...named("button", t("timer.start"))).click();

      expect(startTimer).toHaveBeenCalledWith({
        workMinutes: 25,
        breakMinutes: 15,
      });
    });

    test("keeps Start busy while the timer is being saved", async () => {
      const { startTimer } = await renderPanelTimer();
      const saved = holdAction(vi.mocked(startTimer));
      const start = page.getByRole(...named("button", t("timer.start")));

      await start.click();

      await expect.element(start).toHaveAttribute("aria-busy", "true");
      await expect.element(start).toBeDisabled();

      saved.answer();

      await expect.element(start).toBeEnabled();
    });

    test("says why a timer didn't start", async () => {
      vi.mocked(startCurrentTimerAction).mockResolvedValueOnce({
        kind: "problem",
        text: t("timer.startFailed"),
      });
      await renderInSite(
        <CurrentTimerProvider account={PANEL_ACCOUNT} initial={EMPTY_TIMER}>
          <PanelTimer />
        </CurrentTimerProvider>,
      );

      await page.getByRole(...named("button", t("timer.start"))).click();

      await expect.element(page.getByRole("alert")).toHaveTextContent(t("timer.startFailed"));
    });
  });

  describe("stopping a timer", () => {
    test("stops the timer it shows and offers its lengths again", async () => {
      await renderRunningTimer();
      const saved = holdAction(vi.mocked(stopCurrentTimerAction));

      await stopButton().click();

      await expect(saved.called).resolves.toStrictEqual([{ account: PANEL_ACCOUNT, revision: 4 }]);
      await expect.element(stopButton()).toHaveAttribute("aria-busy", "true");
      await expect
        .element(page.getByRole(...named("button", t("timer.startAgain"))))
        .toBeDisabled();

      saved.answer({
        kind: "saved",
        timer: {
          revision: 5,
          history: [{ schedule: TWENTY_FIVE_FIFTEEN, fromMs: T, untilMs: T + 1 }],
        },
      });

      await expect.poll(panelState).toStrictEqual(STOPPED);
      await expect.element(workSelect()).toHaveValue("25");
      await expect.element(breakSelect()).toHaveValue("15");
    });

    test("says why a timer didn't stop, and keeps it running", async () => {
      await renderRunningTimer();
      vi.mocked(stopCurrentTimerAction).mockRejectedValueOnce(new Error("Offline"));

      await stopButton().click();

      await expect.element(page.getByRole("alert")).toHaveTextContent(t("timer.stopFailed"));
      await expect.element(countdown()).toBeVisible();
      await expect.element(stopButton()).toBeEnabled();
    });

    test("stops a guest's timer", async () => {
      vi.spyOn(Date, "now").mockReturnValue(T);
      startBrowserTimer(TWENTY_FIVE_FIFTEEN);
      await renderInSite(<PanelTimer />);
      await expect.element(countdown()).toBeVisible();

      await stopButton().click();

      await expect.poll(panelState).toStrictEqual(STOPPED);
      await expect.element(workSelect()).toHaveValue("25");
      await expect.element(breakSelect()).toHaveValue("15");
    });
  });

  describe("during a live fight", () => {
    const FIGHT = { schedule: FIFTY_TEN, readAt: T };

    test("shows the fight's timer and offers to share it, with nothing to start or stop it", async () => {
      await renderRunningTimer(FIGHT);

      await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();
      await expect.element(page.getByText(nextBreak(FIFTY_TEN))).toBeVisible();
      await expect
        .element(page.getByRole(...named("button", t("timer.copyTimerUrl"))))
        .toBeVisible();
      expect(page.getByRole("combobox").length).toBe(0);
      expect(panelState()).toStrictEqual({ countdowns: 1, stops: 0, starts: 0 });
      expect(page.getByRole(...named("button", t("timer.startAgain"))).length).toBe(0);
    });

    test("offers the controls again once the page knows that the fight is over", async () => {
      const { rerender } = await renderRunningTimer(FIGHT);
      await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();

      await rerender(runningTimer({ schedule: null, readAt: T + 1 }));

      await expect.element(stopButton()).toBeVisible();
      await expect.element(workSelect()).toBeVisible();
      await expect.element(page.getByText(t("timer.followsFight"))).not.toBeInTheDocument();
      await expect.element(countdown()).toBeVisible();
    });
  });

  test("previews the timer in OBS with the minutes of the next phase", async () => {
    await renderInSite(
      <ObsUrlGenerator
        account={PANEL_ACCOUNT}
        schedule={{ workMinutes: 50, breakMinutes: 10, startMs: T }}
      />,
    );

    await page.getByRole(...named("button", t("timer.copyObsUrl"))).click();

    await expect
      .element(
        page.getByRole(...named("figure", t("timer.obsPreview"))).getByText(
          t("timer.nextWithMinutes", {
            label: t("timer.next", { phase: t("timer.phases.break") }),
            minutes: 10,
          }),
        ),
      )
      .toBeVisible();
  });

  describe("copying the timer's link", () => {
    test("puts the link to the account's own timer on the clipboard and says so", async () => {
      const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      await renderPanelTimer();

      await page.getByRole(...named("button", t("timer.copyTimerUrl"))).click();

      expect(write).toHaveBeenCalledWith(
        new URL(sharedTimerPath(PANEL_ACCOUNT), location.origin).href,
      );
      await expect
        .element(page.getByRole("status").filter({ hasText: t("timer.copied") }))
        .toBeVisible();
    });
  });
});

// The words of a signed-in user's sprints beside their running timer, with
// controlled replies from the server.

import React, { type ContextType, type JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { MS_PER_HOUR, MS_PER_SECOND } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { SprintWords } from "@/domain/features/timer/sprints.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import { named } from "../../../../support/stable/named.ts";
import { PANEL_ACCOUNT, T } from "../../../../support/timer/timer-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/timer/timer-router-test-kit.ts"),
);

const WORDS = 120;
const FIFTY_TEN: TimerSchedule = {
  workMinutes: 50,
  breakMinutes: 10,
  startMs: T,
};
const HISTORY: CurrentTimer["history"] = [{ schedule: FIFTY_TEN, fromMs: T }];
const ACCOUNT_TIMER: ContextType<typeof TimerContext> = {
  account: PANEL_ACCOUNT,
  schedule: FIFTY_TEN,
  history: HISTORY,
  start: (schedule: TimerSchedule): Promise<TimerSchedule> =>
    Promise.resolve(schedule),
};

function atStart(): number {
  return T;
}

function sprintWords(isWrittenToday: boolean): SprintWords {
  return {
    timeZone: "UTC",
    msUntilNextDay: MS_PER_HOUR,
    sprints: [
      {
        startMs: T,
        schedule: FIFTY_TEN,
        words: WORDS,
        writtenToday: isWrittenToday,
      },
    ],
  };
}

// The site's timer as each page's read brings it, in a new object.
function siteTimer(): JSX.Element {
  return (
    <CurrentTimerProvider
      account={PANEL_ACCOUNT}
      initial={{ revision: 1, history: [...HISTORY] }}
    >
      <TimerDisplay clock={atStart} schedule={FIFTY_TEN} />
    </CurrentTimerProvider>
  );
}

// The Timer page, which Next.js keeps while another page shows.
function keptPage(mode: "visible" | "hidden"): JSX.Element {
  return (
    <TimerContext value={ACCOUNT_TIMER}>
      <React.Activity mode={mode}>
        <TimerDisplay clock={atStart} schedule={FIFTY_TEN} />
      </React.Activity>
    </TimerContext>
  );
}

describe("sprint words", () => {
  test("stay beside the timer while a refreshed page reads them again", async () => {
    const reread = Promise.withResolvers<SprintWords>();
    onTestFinished(() => {
      reread.resolve(sprintWords(true));
    });
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce(sprintWords(true))
      .mockReturnValue(reread.promise);
    const { rerender } = await render(siteTimer());
    const words = page.getByText(TIMER_COPY.thisSprint(WORDS));

    await expect.element(words).toBeVisible();

    await rerender(siteTimer());

    await expect.element(words).toBeVisible();
  });

  test("leave Today’s sprints when midnight passes while another page shows", async () => {
    vi.useFakeTimers({
      now: T,
      toFake: ["setTimeout", "clearTimeout", "Date"],
    });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce(sprintWords(true))
      .mockResolvedValue(sprintWords(false));
    const { rerender } = await render(keptPage("visible"));
    const today = page.getByRole(...named("region", TIMER_COPY.sprintsToday));

    await expect.element(today).toBeVisible();

    await rerender(keptPage("hidden"));
    await vi.advanceTimersByTimeAsync(2 * MS_PER_HOUR);
    await rerender(keptPage("visible"));
    await vi.advanceTimersByTimeAsync(MS_PER_SECOND);

    await expect
      .element(page.getByText(TIMER_COPY.thisSprint(WORDS)))
      .toBeVisible();
    await expect.element(today).not.toBeInTheDocument();
  });
});

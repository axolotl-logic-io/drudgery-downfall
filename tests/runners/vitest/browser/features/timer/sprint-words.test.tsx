// The words of a signed-in user's sprints beside their running timer, with
// controlled replies from the server.

import React, { type ContextType, type JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { named } from "#tests/shared/stable/named.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { MS_PER_MINUTE, MS_PER_SECOND } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { SprintWords } from "@/domain/features/timer/sprints.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import { PANEL_ACCOUNT, T } from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

const WORDS = 120;
// Midnight falls within the work period of the sprint that runs.
const MINUTES_UNTIL_MIDNIGHT = 20;
const MS_UNTIL_MIDNIGHT: number = MINUTES_UNTIL_MIDNIGHT * MS_PER_MINUTE;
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
  start: (): Promise<void> => Promise.resolve(),
  stop: (): Promise<void> => Promise.resolve(),
};

function sprintWords(isWrittenToday: boolean): SprintWords {
  return {
    timeZone: "UTC",
    msUntilNextDay: MS_UNTIL_MIDNIGHT,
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

const LATER_SPRINTS: SprintWords["sprints"] = [
  { startMs: T, schedule: FIFTY_TEN, words: 150, writtenToday: true },
];

// Time moves only as the test moves it.
function freezeTime(): void {
  vi.useFakeTimers({
    now: T,
    toFake: ["setTimeout", "clearTimeout", "Date"],
  });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

// The site's timer as each page's read brings it, in a new object.
function siteTimer(): JSX.Element {
  return (
    <CurrentTimerProvider
      account={PANEL_ACCOUNT}
      initial={{ revision: 1, history: [...HISTORY] }}
    >
      <TimerDisplay schedule={FIFTY_TEN} />
    </CurrentTimerProvider>
  );
}

// The Timer page, which Next.js keeps while another page shows.
function keptPage(mode: "visible" | "hidden"): JSX.Element {
  return (
    <TimerContext value={ACCOUNT_TIMER}>
      <React.Activity mode={mode}>
        <TimerDisplay schedule={FIFTY_TEN} />
      </React.Activity>
    </TimerContext>
  );
}

describe("sprint words", () => {
  test("stay beside the timer while a refreshed page reads them again", async () => {
    vi.spyOn(Date, "now").mockReturnValue(T);
    const reread = Promise.withResolvers<SprintWords>();
    onTestFinished(() => {
      reread.resolve(sprintWords(true));
    });
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce(sprintWords(true))
      .mockReturnValue(reread.promise);
    const { rerender } = await render(siteTimer());
    const words = page.getByText("+120 words this sprint");

    await expect.element(words).toBeVisible();

    await rerender(siteTimer());

    await expect.element(words).toBeVisible();
  });

  test("leave Today’s sprints when midnight passes while another page shows", async () => {
    freezeTime();
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce(sprintWords(true))
      .mockResolvedValue(sprintWords(false));
    const { rerender } = await render(keptPage("visible"));
    const today = page.getByRole(...named("region", TIMER_COPY.sprintsToday));

    await expect.element(today).toBeVisible();

    await rerender(keptPage("hidden"));
    await vi.advanceTimersByTimeAsync(2 * MS_UNTIL_MIDNIGHT);
    await rerender(keptPage("visible"));
    await vi.advanceTimersByTimeAsync(MS_PER_SECOND);

    await expect
      .element(page.getByText("+120 words this sprint"))
      .toBeVisible();
    await expect.element(today).not.toBeInTheDocument();
  });

  test("leave Today’s sprints at midnight even if the new day can't be read, until it is", async () => {
    freezeTime();
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce({
        ...sprintWords(true),
        msUntilNextDay: MS_PER_SECOND,
      })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ...sprintWords(true), sprints: LATER_SPRINTS });
    await render(keptPage("visible"));
    const today = page.getByRole(...named("region", TIMER_COPY.sprintsToday));

    await expect.element(today).toBeVisible();

    await vi.advanceTimersByTimeAsync(MS_PER_SECOND);

    await expect.element(today).not.toBeInTheDocument();
    await expect
      .element(page.getByText("+120 words this sprint"))
      .toBeVisible();

    await expect.poll(() => readSprintWordsAction).toHaveBeenCalledTimes(2);
    globalThis.dispatchEvent(new Event("online"));

    await expect
      .element(page.getByText("+150 words this sprint"))
      .toBeVisible();
    await expect.element(today).toBeVisible();
  });

  test("leave Today’s sprints when the device wakes after midnight", async () => {
    freezeTime();
    vi.mocked(readSprintWordsAction)
      .mockResolvedValueOnce(sprintWords(true))
      .mockResolvedValue(sprintWords(false));
    await render(keptPage("visible"));
    const today = page.getByRole(...named("region", TIMER_COPY.sprintsToday));

    await expect.element(today).toBeVisible();

    vi.setSystemTime(T + 2 * MS_UNTIL_MIDNIGHT);
    document.dispatchEvent(new Event("visibilitychange"));

    await expect.element(today).not.toBeInTheDocument();
  });
});

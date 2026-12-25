// The account's timer in several open tabs of the site: which one plays its
// sounds, and how the others learn of a change. The test takes the part of
// another tab.

import { usePathname } from "next/navigation";
import type { JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  effects,
  listenForSounds,
} from "#tests/runners/vitest/browser/shared/sound-test-kit.ts";
import {
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  press,
  settled,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { stopCurrentTimerAction } from "@/actions/features/timer/current-timer-actions.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { SOUND_LOCK } from "@/hooks/features/timer/use-sound-tab.ts";
import {
  countdown,
  minutesAfter,
  PANEL_ACCOUNT,
  phaseHeading,
  T,
} from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

const OWN: TimerSchedule = { workMinutes: 25, breakMinutes: 5, startMs: T };
const SHARED: TimerSchedule = { workMinutes: 50, breakMinutes: 10, startMs: T };
const OTHER_ACCOUNT = sampleUserId("00000000-0000-4000-8000-000000000002");
const CYCLE_MINUTES = 30;

function accountTimer(content: JSX.Element): JSX.Element {
  return (
    <CurrentTimerProvider
      account={PANEL_ACCOUNT}
      initial={{ revision: 1, history: [{ schedule: OWN, fromMs: T }] }}
    >
      {content}
    </CurrentTimerProvider>
  );
}

// The site's clock at the timer's start, and how to move it on.
function siteClock(): (minutes: number) => void {
  vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
  const clock = vi.spyOn(Date, "now").mockReturnValue(T);
  return (minutes: number): void => {
    clock.mockReturnValue(minutesAfter(OWN, minutes));
    document.dispatchEvent(new Event("visibilitychange"));
  };
}

// Another tab that plays the timer's sounds, and how to close it.
async function openPlayingTab(): Promise<() => Promise<void>> {
  const opened = Promise.withResolvers<void>();
  const closed = Promise.withResolvers<void>();
  const tab = navigator.locks.request(SOUND_LOCK, async () => {
    opened.resolve();
    await closed.promise;
  });
  await opened.promise;
  return async (): Promise<void> => {
    closed.resolve();
    await tab;
  };
}

function announcement(): ReturnType<typeof page.getByRole> {
  return page
    .getByRole("status")
    .filter({ hasText: TIMER_COPY.phaseStarted("break") });
}

async function locks(): Promise<Record<"held" | "waiting", number>> {
  const { held = [], pending = [] } = await navigator.locks.query();
  return { held: held.length, waiting: pending.length };
}

// One tab holds the lock, and no other waits for it.
const ONE_TAB = { held: 1, waiting: 0 };

describe("the account timer's sounds", () => {
  test("play in one tab, and in another after that one closes", async () => {
    const played = listenForSounds();
    const moveTo = siteClock();
    const closePlayingTab = await openPlayingTab();
    await render(accountTimer(<OwnTimer />));
    await expect.poll(locks).toStrictEqual({ held: 1, waiting: 1 });

    moveTo(OWN.workMinutes);
    await expect.element(phaseHeading("Break")).toBeVisible();
    await settled();
    expect(played()).toStrictEqual([]);

    await closePlayingTab();
    await expect.poll(locks).toStrictEqual(ONE_TAB);
    await settled();
    expect(played()).toStrictEqual([]);

    moveTo(CYCLE_MINUTES);
    await expect.element(phaseHeading("Work")).toBeVisible();
    await settled();
    expect(played()).toStrictEqual(effects("work-begins"));
  });

  test("wait for a tab that the browser lets play", async () => {
    siteClock();
    const refuse = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockRejectedValue(new DOMException("Refused", "NotAllowedError"));
    await render(accountTimer(<OwnTimer />));
    await expect.element(phaseHeading("Work")).toBeVisible();
    await expect.poll(() => refuse.mock.calls.length).toBe(1);
    await settled();
    await expect(locks()).resolves.toStrictEqual({ held: 0, waiting: 0 });

    listenForSounds();
    await press("a");

    await expect.poll(locks).toStrictEqual(ONE_TAB);
  });

  test("are left to the other tabs while this one shows another account's timer", async () => {
    listenForSounds();
    siteClock();
    const { rerender } = await render(accountTimer(<OwnTimer />));
    await expect.poll(locks).toStrictEqual(ONE_TAB);

    await rerender(
      accountTimer(<SharedTimer account={OTHER_ACCOUNT} initial={SHARED} />),
    );
    await expect.poll(locks).toStrictEqual({ held: 0, waiting: 0 });

    await rerender(accountTimer(<OwnTimer />));
    await expect.poll(locks).toStrictEqual(ONE_TAB);
  });

  test("play in a browser without the Web Locks API", async () => {
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    });
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, "locks");
    });
    const played = listenForSounds();
    const moveTo = siteClock();
    await render(accountTimer(<OwnTimer />));
    await expect.element(phaseHeading("Work")).toBeVisible();
    await settled();

    moveTo(OWN.workMinutes);
    await expect.element(phaseHeading("Break")).toBeVisible();
    await settled();
    expect(played()).toStrictEqual(effects("break-begins"));
  });
});

// Where a screen reader reads the page beside an open panel, only one of them
// announces. It doesn't read a page that a panel covers.
describe("a new period with the Timer panel open", () => {
  test.for([
    { open: "beside the Timer page", viewport: LAPTOP_VIEWPORT, count: 1 },
    { open: "over the Timer page", viewport: PHONE_VIEWPORT, count: 2 },
  ])(
    "is announced by $count of the displays $open",
    async ({ viewport, count }) => {
      await setViewport(viewport);
      const moveTo = siteClock();
      await render(
        accountTimer(
          <>
            <OwnTimer />
            <PanelTimer />
          </>,
        ),
      );
      await expect.element(countdown()).toHaveLength(2);

      moveTo(OWN.workMinutes);

      await expect.element(phaseHeading("Break")).toHaveLength(2);
      await expect.element(announcement()).toHaveLength(count);
    },
  );

  test("is announced by the panel beside another page", async () => {
    vi.mocked(usePathname).mockReturnValue("/");
    await setViewport(LAPTOP_VIEWPORT);
    const moveTo = siteClock();
    await render(accountTimer(<PanelTimer />));
    await expect.element(countdown()).toBeVisible();

    moveTo(OWN.workMinutes);

    await expect.element(announcement()).toHaveLength(1);
  });
});

// Two providers on one page hear each other as two tabs do.
test("a timer stopped in one tab stops in the others at once, and plays no more sounds", async () => {
  const played = listenForSounds();
  const moveTo = siteClock();
  vi.mocked(stopCurrentTimerAction).mockResolvedValueOnce({
    kind: "saved",
    timer: {
      revision: 2,
      history: [{ schedule: OWN, fromMs: T, untilMs: T + 1 }],
    },
  });
  await render(
    <>
      {accountTimer(<PanelTimer />)}
      {accountTimer(<OwnTimer />)}
    </>,
  );
  await expect.element(countdown()).toHaveLength(2);

  await page.getByRole(...named("button", TIMER_COPY.stop)).click();

  await expect.element(page.getByText(TIMER_COPY.idle)).toBeVisible();
  await expect.element(countdown()).not.toBeInTheDocument();

  moveTo(OWN.workMinutes);
  await settled();
  expect(played()).toStrictEqual([]);
});

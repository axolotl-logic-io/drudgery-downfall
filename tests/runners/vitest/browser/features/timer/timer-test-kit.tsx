// For the timer's browser tests: a running timer or the
// Timer panel's controls rendered with a clock the test sets, and the tab
// brought back into view, which makes the timer read the clock again. The test
// file mocks next/navigation with timer-router-test-kit.ts.

import { vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { boxOfNow } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";

// 15 November 2026, 09:00 UTC: when the tests' timers start.
const T: number = Date.parse("2026-11-15T09:00:00Z");

interface TestClock {
  readonly read: () => number;
  readonly returnToTabAt: (nowMs: number) => void;
}

// Each render owns the time it reads, including when the tab returns from
// the background or a sleeping device.
function createTimerClock(initialMs: number): TestClock {
  let nowMs = initialMs;
  return {
    read: (): number => nowMs,
    returnToTabAt: (nextMs: number): void => {
      nowMs = nextMs;
      document.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

const PANEL_ACCOUNT: UserId = sampleUserId(
  "00000000-0000-4000-8000-000000000001",
);

// The Timer panel's controls for a signed-in account with no timer running.
async function renderPanelTimer(): Promise<
  Pick<TestClock, "returnToTabAt"> & {
    readonly startTimer: (durations: TimerDurations) => Promise<void>;
  }
> {
  const { read, returnToTabAt } = createTimerClock(T);
  const startTimer = vi.fn(
    (_durations: TimerDurations): Promise<void> => Promise.resolve(),
  );
  await render(
    <TimerContext
      value={{
        account: PANEL_ACCOUNT,
        schedule: undefined,
        history: [],
        start: startTimer,
        stop: () => Promise.resolve(),
      }}
    >
      <PanelTimer clock={read} />
    </TimerContext>,
  );
  return { returnToTabAt, startTimer };
}

// The schedule running, with the clock at nowMs, under the header and
// trail of the Timer page.
async function renderTimer(
  schedule: TimerSchedule,
  nowMs: number = schedule.startMs,
): Promise<Pick<TestClock, "returnToTabAt">> {
  const { read, returnToTabAt } = createTimerClock(nowMs);
  await render(
    <>
      <PageHeader
        panel={<SitePanel links={<SiteLinks signedIn={false} />} />}
        showTimerPanel={false}
        trail={<TrailBand items={[{ label: TIMER_COPY.heading }]} />}
      />
      <TimerDisplay clock={read} schedule={schedule} />
    </>,
  );
  return { returnToTabAt };
}

// The time minutes after the start of schedule.
function minutesAfter(schedule: TimerSchedule, minutes: number): number {
  return schedule.startMs + minutes * MS_PER_MINUTE;
}

// The running timer's phase name, as shown.
function phaseHeading(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("heading", name, { level: 2 }));
}

// The running timer's countdown, as shown.
function countdown(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("timer", TIMER_COPY.remainingLabel));
}

// The running timer's stage, which holds its illustration.
function timerStage(): Element {
  return page.getByRole(...named("region", TIMER_COPY.displayLabel)).element();
}

// Whether the page draws `element`: it isn't hidden and has a size.
function isDrawn(element: Element): boolean {
  const box = boxOfNow(element);
  return box.width > 0 && box.height > 0;
}

// The hourglass's sand, which the tests read its progress from: the shapes
// timer-hourglass.tsx marks data-sand-top and data-sand-bottom, whatever
// they are drawn with.
interface Sand {
  readonly top: SVGGraphicsElement;
  readonly bottom: SVGGraphicsElement;
}

// The hourglass's sand, which every running timer draws.
function shownSand(): Sand {
  const stage = timerStage();
  const top = stage.querySelector("[data-sand-top]");
  const bottom = stage.querySelector("[data-sand-bottom]");
  if (
    !(
      top instanceof SVGGraphicsElement && bottom instanceof SVGGraphicsElement
    ) ||
    top.ownerSVGElement === null ||
    !isDrawn(top.ownerSVGElement)
  ) {
    throw new Error(
      "The timer shows no hourglass's sand (data-sand-top and data-sand-bottom)",
    );
  }
  return { top, bottom };
}

// How tall a bowl's sand is drawn, in the hourglass's units.
function sandHeight(bowl: SVGGraphicsElement): number {
  return bowl.getBBox().height;
}

const CLIP_REFERENCE = /url\(["']?#(?<id>[^"')]+)["']?\)/u;

// The element a url(#id) paint or clip-path names, or null.
function referenced(value: string): Element | null {
  const { groups: { id = "" } = {} } = CLIP_REFERENCE.exec(value) ?? {};
  if (id === "") {
    return null;
  }
  return document.querySelector(`#${CSS.escape(id)}`);
}

// How tall the top bowl is: the shape its sand is clipped to.
function bowlHeight(top: SVGGraphicsElement): number {
  const shape = referenced(getComputedStyle(top).clipPath)?.firstElementChild;
  if (!(shape instanceof SVGGraphicsElement)) {
    throw new Error(
      "The hourglass's top sand isn't clipped to its bowl's shape; update how timer-test-kit.tsx measures a full bowl",
    );
  }
  return shape.getBBox().height;
}

// The fraction of the period the illustration shows as passed: how much of
// the top bowl has drained.
function progressShown(): number {
  const { top } = shownSand();
  return 1 - sandHeight(top) / bowlHeight(top);
}

export {
  countdown,
  minutesAfter,
  PANEL_ACCOUNT,
  phaseHeading,
  progressShown,
  renderPanelTimer,
  renderTimer,
  T,
};

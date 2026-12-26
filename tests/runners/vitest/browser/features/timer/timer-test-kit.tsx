import { vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { boxOfNow } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { PageHeader, SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { TrailBand } from "@/client/features/site/trail-band.tsx";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { TimerContext } from "@/client/features/timer/use-account-timer.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";

const T = Date.parse("2026-11-15T09:00:00Z");

interface TestClock {
  readonly returnToTabAt: (nowMs: number) => void;
}

function createTimerClock(initialMs: number): TestClock {
  const now = vi.spyOn(Date, "now").mockReturnValue(initialMs);
  return {
    returnToTabAt: (nextMs: number): void => {
      now.mockReturnValue(nextMs);
      document.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

const PANEL_ACCOUNT: UserId = sampleUserId(
  "00000000-0000-4000-8000-000000000001",
);

async function renderPanelTimer(): Promise<
  TestClock & {
    readonly startTimer: (durations: TimerDurations) => Promise<void>;
  }
> {
  const { returnToTabAt } = createTimerClock(T);
  const startTimer = vi.fn(
    (_durations: TimerDurations): Promise<void> => Promise.resolve(),
  );
  await renderInSite(
    <TimerContext
      value={{
        account: PANEL_ACCOUNT,
        schedule: undefined,
        history: [],
        start: startTimer,
        stop: () => Promise.resolve(),
        follow: () => Promise.resolve(),
      }}
    >
      <PanelTimer />
    </TimerContext>,
  );
  return { returnToTabAt, startTimer };
}

async function renderTimer(
  schedule: TimerSchedule,
  nowMs: number = schedule.startMs,
): Promise<TestClock> {
  const { returnToTabAt } = createTimerClock(nowMs);
  await render(
    <>
      <PageHeader
        panel={<SitePanel links={<SiteLinks signedIn={false} />} />}
        showTimerPanel={false}
        trail={<TrailBand items={[{ label: t("timer.heading") }]} />}
      />
      <TimerDisplay schedule={schedule} />
    </>,
  );
  return { returnToTabAt };
}

function minutesAfter(schedule: TimerSchedule, minutes: number): number {
  return schedule.startMs + minutes * MS_PER_MINUTE;
}

function phaseHeading(phase: "work" | "break"): Locator {
  return page.getByRole(
    ...named("heading", t(`timer.phases.${phase}`), { level: 2 }),
  );
}

function countdown(): Locator {
  return page.getByRole(...named("timer", t("timer.remainingLabel")));
}

function timerStage(): Element {
  return page.getByRole(...named("region", t("timer.displayLabel"))).element();
}

function isDrawn(element: Element): boolean {
  const box = boxOfNow(element);
  return box.width > 0 && box.height > 0;
}

interface Sand {
  readonly top: SVGGraphicsElement;
  readonly bottom: SVGGraphicsElement;
}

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

function sandHeight(bowl: SVGGraphicsElement): number {
  return bowl.getBBox().height;
}

const CLIP_REFERENCE = /url\(["']?#(?<id>[^"')]+)["']?\)/u;

function referenced(value: string): Element | null {
  const { groups: { id = "" } = {} } = CLIP_REFERENCE.exec(value) ?? {};
  if (id === "") {
    return null;
  }
  return document.querySelector(`#${CSS.escape(id)}`);
}

function bowlHeight(top: SVGGraphicsElement): number {
  const shape = referenced(getComputedStyle(top).clipPath)?.firstElementChild;
  if (!(shape instanceof SVGGraphicsElement)) {
    throw new Error(
      "The hourglass's top sand isn't clipped to its bowl's shape; update how timer-test-kit.tsx measures a full bowl",
    );
  }
  return shape.getBBox().height;
}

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

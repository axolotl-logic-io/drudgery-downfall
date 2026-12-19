"use client";

import Link from "next/link";
import { type JSX, useEffect, useId, useSyncExternalStore } from "react";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import { rememberDurations } from "@/client/features/timer/remembered-durations.ts";
import {
  currentSprintWords,
  useSprintWords,
} from "@/client/features/timer/use-sprint-words.ts";
import { useTimerNow } from "@/client/features/timer/use-timer-now.ts";
import { useTimerSounds } from "@/client/features/timer/use-timer-sounds.ts";
import { systemNowMs } from "@/shared/domain/clock.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  formatRemaining,
  TIMER_SETUP_PATH,
  type TimerPhase,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import {
  type SprintWords,
  sameSchedule,
} from "@/shared/domain/timer/sprints.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  readAppliedTheme,
  subscribeToThemeChoice,
} from "@/shared/presentation/themes/theme-choice.ts";
import {
  DEFAULT_THEME,
  findTheme,
  THEME_TIMER_FACES,
  type Theme,
} from "@/shared/presentation/themes/themes.ts";
import { TIMER_STAGE_CLASSES } from "@/shared/presentation/timer/timer-classes.ts";
import { TimerDial } from "@/shared/presentation/timer/timer-dial.tsx";
import { TimerHourglass } from "@/shared/presentation/timer/timer-hourglass.tsx";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { ProgressArc } from "@/shared/presentation/ui/progress-arc.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

// The ring's centre in the face's view. Each theme sets the ring's radius
// and stroke in CSS; this radius is the contract's default.
const RING_CENTRE = 210;
const RING_RADIUS = 164;
const MS_PER_HOUR = 3_600_000;
const FACE_CLASSES =
  "@container relative grid timer-dial:aspect-square min-h-(--timer-face-height) w-timer-face grid-cols-timer-face place-items-center gap-2.5 p-(--timer-face-padding) data-[sprint=true]:mb-(--timer-words-height) timer-in-panel:gap-0";

function serverTheme(): Theme {
  return DEFAULT_THEME;
}

// The nearest known appearance chooses one illustration. The name and
// countdown are shared by both faces.
function TimerFace({
  phase,
  theme,
  upcoming,
  words,
  reserveSprintSpace = false,
}: {
  readonly theme?: Theme;
  readonly words: number | undefined;
  readonly upcoming?: number | undefined;
  readonly phase: Extract<TimerPhase, { kind: "work" | "break" }>;
  readonly reserveSprintSpace?: boolean;
}): JSX.Element {
  const applied = useSyncExternalStore(
    subscribeToThemeChoice,
    readAppliedTheme,
    serverTheme,
  );
  const drawing =
    THEME_TIMER_FACES[theme ?? findTheme(applied) ?? DEFAULT_THEME];
  let next = TIMER_COPY.next("break");
  if (phase.kind === "break") {
    next = TIMER_COPY.next("work");
  }
  if (upcoming !== undefined) {
    next = TIMER_COPY.nextWithMinutes(next, upcoming);
  }
  let sprint: string | undefined;
  if (words !== undefined) {
    sprint = TIMER_COPY.sprintWords(words);
    if (phase.kind === "work") {
      sprint = TIMER_COPY.thisSprint(words);
    }
  }
  return (
    <div
      className={FACE_CLASSES}
      data-timer-layout-face=""
      data-sprint={reserveSprintSpace === true || sprint !== undefined}
    >
      {drawing === "hourglass" && (
        <TimerHourglass elapsedFraction={phase.elapsedFraction} />
      )}
      {drawing === "dial" && <DialFace phase={phase} />}
      <div
        className="flex timer-in-panel:max-w-full flex-col timer-viewport:timer-dial:items-center timer-viewport:timer-viewport-compact:items-center timer-viewport:items-stretch justify-self-stretch"
        data-timer-readout=""
      >
        <div className="relative">
          <h2 className="text-(length:--timer-phase-size) timer-dial:absolute inset-x-0 bottom-full font-normal font-timer-phase timer-viewport:text-timer-page-phase leading-timer-phase">
            {TIMER_COPY.phase(phase.kind)}
          </h2>
          <p
            aria-label={TIMER_COPY.remainingLabel}
            className="text-(length:--timer-number-size) font-medium font-timer-numeral timer-viewport:text-timer-page-number lining-nums tabular-nums leading-timer-countdown tracking-tighter data-[hours=true]:text-timer-hours timer-viewport:data-[hours=true]:text-timer-page-hours"
            data-hours={phase.remainingMs >= MS_PER_HOUR}
            role="timer"
          >
            {formatRemaining(phase.remainingMs)}
          </p>
        </div>
        {(reserveSprintSpace === true || sprint !== undefined) && (
          <p
            aria-hidden={sprint === undefined}
            className="timer-sprint-words timer-dial:absolute inset-x-0 top-(--timer-next-offset) mt-1 min-h-lh font-semibold text-sm tabular-nums"
          >
            {sprint}
          </p>
        )}
        <p
          data-timer-next=""
          className="timer-in-panel:static timer-dial:absolute relative timer-in-panel:inset-x-0 top-(--timer-next-offset) mt-(--timer-next-margin) timer-in-panel:mt-2 pt-(--timer-next-padding) timer-dial:font-heading text-foreground text-sm tracking-timer-next before:absolute timer-viewport:timer-viewport-compact:before:start-timer-next-rule before:top-0 timer-dial:before:hidden timer-in-panel:before:hidden before:w-12 before:border-line before:border-t max-timer-hourglass:before:start-timer-next-rule [.timer-sprint-words+&]:top-timer-next-after-words"
        >
          {next}
        </p>
      </div>
    </div>
  );
}

function DialFace({
  phase,
}: {
  readonly phase: Extract<TimerPhase, { kind: "work" | "break" }>;
}): JSX.Element {
  const giltId = useId();
  let arc = "";
  if (phase.kind === "break") {
    arc = "stroke-accent";
  }
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 timer-in-panel:col-start-1 timer-in-panel:row-start-1 size-full"
      viewBox="0 0 420 420"
    >
      <defs>
        <pattern
          id={giltId}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <rect className="fill-(--timer-arc)" width="12" height="12" />
          <path
            className="fill-none stroke-background"
            strokeWidth="0.7"
            opacity="var(--timer-hatch-opacity)"
            d="M0 0 12 12M-6 6l12 12M6-6l12 12"
          />
        </pattern>
      </defs>
      <TimerDial elapsedFraction={phase.elapsedFraction} />
      <ProgressArc
        arcClassName={`svg-radius-timer-progress stroke-(length:--timer-stroke) ${arc}`}
        trackClassName="svg-radius-timer-progress stroke-(length:--timer-stroke) stroke-(--timer-track) opacity-20"
        centre={RING_CENTRE}
        fraction={phase.elapsedFraction}
        paint={`url(#${giltId})`}
        radius={RING_RADIUS}
      />
    </svg>
  );
}

const SPRINT_CLOCKS = new Map<string, Intl.DateTimeFormat>();

function sprintClock(timeZone: string): Intl.DateTimeFormat {
  const cached = SPRINT_CLOCKS.get(timeZone);
  if (cached !== undefined) {
    return cached;
  }
  const clock = new Intl.DateTimeFormat("en", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
  });
  SPRINT_CLOCKS.set(timeZone, clock);
  return clock;
}

function SprintPassage({
  words,
}: {
  readonly words: SprintWords;
}): JSX.Element | null {
  const today = words.sprints.filter(({ writtenToday }) => writtenToday);
  if (today.length === 0) {
    return null;
  }
  const time = sprintClock(words.timeZone);
  return (
    <section
      className="timer-dial:mt-9 timer-in-panel:timer-dial:mt-6 w-full max-w-80 border-line/50 border-t pt-3 text-sm tabular-nums"
      aria-label={TIMER_COPY.sprintsToday}
    >
      <h3 className="font-semibold">{TIMER_COPY.sprintsToday}</h3>
      <ol>
        {today.map(({ startMs, schedule, words: total }) => (
          <li
            className="flex flex-wrap justify-between gap-2 border-line/50 border-b py-1"
            key={`${schedule.startMs}/${schedule.workMinutes}/${schedule.breakMinutes}/${startMs}`}
          >
            <time dateTime={new Date(startMs).toISOString()}>
              {time.format(startMs)}
            </time>
            <span>{TIMER_COPY.sprintWords(total)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// A running timer: the schedule's current phase, the time left of it and
// its progress, kept to the browser's clock. Timer preferences are in the trail band (timer-trail-tools.tsx). It
// plays the timer's sound as each period begins, and remembers the
// schedule's durations for setup in this tab. A schedule that hasn't
// started yet shows no countdown.
function TimerDisplay({
  schedule,
  clock = systemNowMs,
  showNextDuration = false,
  questId,
  shared = false,
}: {
  readonly schedule: TimerSchedule;
  readonly shared?: boolean;
  readonly showNextDuration?: boolean;
  readonly questId?: GrimoireId | undefined;
  // The current time in milliseconds since the epoch.
  readonly clock?: () => number;
}): JSX.Element {
  const current = useAccountTimer();
  let accountTimer: typeof current;
  if (
    shared === false &&
    current?.schedule !== undefined &&
    sameSchedule(current.schedule, schedule)
  ) {
    accountTimer = current;
  }
  const timer = useTimerNow(schedule, clock);
  const now = timer?.now;
  const phase = timer?.phase;
  let soundTime = now;
  if (current?.schedule !== undefined) {
    soundTime = undefined;
  }
  useTimerSounds(schedule, soundTime, phase);
  const words = useSprintWords(
    accountTimer?.account,
    accountTimer?.history,
    questId,
  );
  const { workMinutes, breakMinutes } = schedule;

  useEffect(() => {
    if (shared === false) {
      rememberDurations({ workMinutes, breakMinutes });
    }
  }, [shared, workMinutes, breakMinutes]);

  if (phase?.kind === "not-started") {
    return <InvalidTimer />;
  }
  let upcoming: number | undefined;
  if (showNextDuration === true && phase !== undefined) {
    upcoming = breakMinutes;
    if (phase.kind === "break") {
      upcoming = workMinutes;
    }
  }
  return (
    <section
      aria-label={TIMER_COPY.displayLabel}
      className={TIMER_STAGE_CLASSES}
      data-timer-stage=""
    >
      {phase === undefined && (
        <div aria-hidden="true" className={FACE_CLASSES} />
      )}
      {phase !== undefined && (
        <TimerFace
          phase={phase}
          reserveSprintSpace={accountTimer !== undefined}
          upcoming={upcoming}
          words={currentSprintWords(words, schedule, now)}
        />
      )}
      {words !== undefined && <SprintPassage words={words} />}
      <p className="sr-only" role="status">
        {phase !== undefined && TIMER_COPY.phaseStarted(phase.kind)}
      </p>
    </section>
  );
}

// What a timer link shows when it names no schedule the site can show:
// why, and the way to set up a timer.
function InvalidTimer(): JSX.Element {
  return (
    <div className="flex flex-col items-start gap-4">
      <Heading>{TIMER_COPY.invalidHeading}</Heading>
      <Notice>{TIMER_COPY.invalid}</Notice>
      <Link href={TIMER_SETUP_PATH} {...buttonAppearance({})}>
        {TIMER_COPY.invalidAction}
      </Link>
    </div>
  );
}

export { InvalidTimer, TimerDisplay, TimerFace };

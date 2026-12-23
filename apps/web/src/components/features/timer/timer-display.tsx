"use client";

import { type JSX, useEffect, useId, useSyncExternalStore } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { ProgressArc } from "@/components/base/progress-arc.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import {
  readAppliedTheme,
  subscribeToThemeChoice,
} from "@/components/features/appearance/theme-choice.ts";
import {
  DEFAULT_THEME,
  findTheme,
  THEME_TIMER_FACES,
  type Theme,
} from "@/components/features/appearance/themes.ts";
import { formatRemaining } from "@/components/features/timer/countdown.ts";
import { TIMER_STAGE_CLASSES } from "@/components/features/timer/timer-classes.ts";
import { TimerDial } from "@/components/features/timer/timer-dial.tsx";
import { TimerHourglass } from "@/components/features/timer/timer-hourglass.tsx";
import { MS_PER_HOUR } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { SprintWords } from "@/domain/features/timer/sprints.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import { rememberDurations } from "@/hooks/features/timer/use-remembered-durations.ts";
import {
  currentSprintWords,
  useSprintWords,
} from "@/hooks/features/timer/use-sprint-words.ts";
import { useTimerNow } from "@/hooks/features/timer/use-timer-now.ts";
import { useTimerSounds } from "@/hooks/features/timer/use-timer-sounds.ts";
import { isSameSchedule } from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

// The ring's centre in the face's view. Each theme sets the ring's radius
// and stroke in CSS; this radius is the contract's default.
const RING_CENTRE = 210;
const RING_RADIUS = 164;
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
        className="flex flex-col justify-self-stretch timer-viewport:items-stretch timer-viewport:timer-viewport-compact:items-center timer-viewport:timer-dial:items-center timer-in-panel:max-w-full"
        data-timer-readout=""
      >
        <div className="relative">
          <h2 className="inset-x-0 bottom-full font-timer-phase leading-timer-phase font-normal text-(length:--timer-phase-size) timer-viewport:text-timer-page-phase timer-dial:absolute">
            {TIMER_COPY.phase(phase.kind)}
          </h2>
          <p
            aria-label={TIMER_COPY.remainingLabel}
            className="font-timer-numeral leading-timer-countdown font-medium tracking-tighter text-(length:--timer-number-size) lining-nums tabular-nums data-[hours=true]:text-timer-hours timer-viewport:text-timer-page-number timer-viewport:data-[hours=true]:text-timer-page-hours"
            data-hours={phase.remainingMs >= MS_PER_HOUR}
            role="timer"
          >
            {formatRemaining(phase.remainingMs)}
          </p>
        </div>
        {(reserveSprintSpace === true || sprint !== undefined) && (
          <p
            aria-hidden={sprint === undefined}
            className="timer-sprint-words inset-x-0 top-(--timer-next-offset) mt-1 min-h-lh text-sm font-semibold tabular-nums timer-dial:absolute"
          >
            {sprint}
          </p>
        )}
        <p
          data-timer-next=""
          className="relative top-(--timer-next-offset) mt-(--timer-next-margin) pt-(--timer-next-padding) text-sm tracking-timer-next text-foreground before:absolute before:top-0 before:w-12 before:border-t before:border-line max-timer-hourglass:before:start-timer-next-rule timer-viewport:timer-viewport-compact:before:start-timer-next-rule timer-dial:absolute timer-dial:font-heading timer-dial:before:hidden timer-in-panel:static timer-in-panel:inset-x-0 timer-in-panel:mt-2 timer-in-panel:before:hidden [.timer-sprint-words+&]:top-timer-next-after-words"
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
  const arc = phase.kind === "break" ? "stroke-accent" : "";
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full timer-in-panel:col-start-1 timer-in-panel:row-start-1"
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
      className="w-full max-w-80 border-t border-line-soft pt-3 text-sm tabular-nums timer-dial:mt-9 timer-in-panel:timer-dial:mt-6"
      aria-label={TIMER_COPY.sprintsToday}
    >
      <Heading as="h3" size="group">
        {TIMER_COPY.sprintsToday}
      </Heading>
      <ol>
        {today.map(({ startMs, schedule, words: total }) => (
          <li
            className="flex flex-wrap justify-between gap-2 border-b border-line-row py-1"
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
// its progress, kept to the browser's clock. It plays the timer's sound as
// each period begins, and remembers the schedule's durations for the Timer
// panel in this tab. A schedule that hasn't
// started yet shows no countdown.
function TimerDisplay({
  schedule,
  clock = systemNowMs,
  showNextDuration = false,
  grimoireId,
  shared = false,
}: {
  readonly schedule: TimerSchedule;
  readonly shared?: boolean;
  readonly showNextDuration?: boolean;
  readonly grimoireId?: GrimoireId | undefined;
  // The current time in milliseconds since the epoch.
  readonly clock?: () => number;
}): JSX.Element {
  const current = useAccountTimer();
  const accountTimer: typeof current =
    shared === false &&
    current?.schedule !== undefined &&
    isSameSchedule(current.schedule, schedule)
      ? current
      : undefined;
  const timer = useTimerNow(schedule, clock);
  const now = timer?.now;
  const phase = timer?.phase;
  const soundTime = current?.schedule === undefined ? now : undefined;
  useTimerSounds(schedule, soundTime, phase);
  const words = useSprintWords(
    accountTimer?.account,
    accountTimer?.history,
    grimoireId,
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

// What a timer link shows when it names no schedule the site can show, and
// why. The Timer panel starts a timer.
function InvalidTimer(): JSX.Element {
  return (
    <Stack gap={4} align="start">
      <Heading>{TIMER_COPY.invalidHeading}</Heading>
      <Notice>{TIMER_COPY.invalid}</Notice>
    </Stack>
  );
}

export { InvalidTimer, TimerDisplay, TimerFace };

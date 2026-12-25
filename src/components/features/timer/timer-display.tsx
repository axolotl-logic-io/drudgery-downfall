"use client";

import { type JSX, useEffect, useState } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { formatRemaining } from "@/components/features/timer/countdown.ts";
import { TIMER_STAGE_CLASSES } from "@/components/features/timer/timer-classes.ts";
import { TimerHourglass } from "@/components/features/timer/timer-hourglass.tsx";
import { MS_PER_HOUR } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type {
  TimerDurations,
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

const FACE_CLASSES =
  "@container grid min-h-(--timer-face-height) w-timer-face grid-cols-timer-face place-items-center gap-2.5 p-(--timer-face-padding) timer-in-panel:gap-0";

// One period of the timer: the hourglass, with the phase and countdown beside
// or below it.
function TimerFace({
  schedule,
  phase,
  words,
  reserveSprintSpace = false,
}: {
  readonly schedule: TimerDurations;
  readonly words: number | undefined;
  readonly phase: TimerPhase;
  readonly reserveSprintSpace?: boolean;
}): JSX.Element {
  let next = TIMER_COPY.nextWithMinutes(
    TIMER_COPY.next("break"),
    schedule.breakMinutes,
  );
  if (phase.kind === "break") {
    next = TIMER_COPY.nextWithMinutes(
      TIMER_COPY.next("work"),
      schedule.workMinutes,
    );
  }
  let sprint: string | undefined;
  if (words !== undefined) {
    sprint = TIMER_COPY.sprintWords(words);
    if (phase.kind === "work") {
      sprint = TIMER_COPY.thisSprint(words);
    }
  }
  return (
    <div className={FACE_CLASSES} data-timer-layout-face="">
      <TimerHourglass elapsedFraction={phase.elapsedFraction} />
      <div
        className="flex flex-col justify-self-stretch timer-viewport:items-stretch timer-viewport:timer-viewport-compact:items-center timer-in-panel:max-w-full"
        data-timer-readout=""
      >
        <div>
          <h2 className="font-timer-phase leading-timer-phase font-normal text-(length:--timer-phase-size) timer-viewport:text-timer-page-phase">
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
            className="mt-1 min-h-lh text-sm font-semibold tabular-nums"
          >
            {sprint}
          </p>
        )}
        <p
          data-timer-next=""
          className="relative mt-(--timer-next-margin) pt-(--timer-next-padding) text-sm tracking-timer-next text-foreground before:absolute before:top-0 before:w-12 before:border-t before:border-line max-timer-hourglass:before:start-timer-next-rule timer-viewport:timer-viewport-compact:before:start-timer-next-rule timer-in-panel:mt-2 timer-in-panel:before:hidden"
        >
          {next}
        </p>
      </div>
    </div>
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
      className="w-full max-w-80 border-t border-line-soft pt-3 text-sm tabular-nums"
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

// Tells screen readers of each phase that begins after the first one shown.
function PhaseAnnouncement({
  phase,
}: {
  readonly phase: TimerPhase;
}): JSX.Element {
  const [firstStartMs] = useState(phase.startMs);
  return (
    <p className="sr-only" role="status">
      {phase.startMs !== firstStartMs && TIMER_COPY.phaseStarted(phase.kind)}
    </p>
  );
}

// A running timer: the schedule's current phase, the time left of it and
// its progress, kept to the browser's clock. It plays the timer's sound as
// each period begins, unless the account's timer runs: CurrentTimerProvider
// plays that one on every page. Another account's timer always plays, and
// silences the reader's own. The schedule's durations are remembered for the
// Timer panel in this tab, unless they are another account's.
function TimerDisplay({
  schedule,
  clock = systemNowMs,
  grimoireId,
  shared = false,
  announcedElsewhere = false,
}: {
  readonly schedule: TimerSchedule;
  readonly shared?: boolean;
  // Whether the page has another display of this timer that announces it.
  readonly announcedElsewhere?: boolean;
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
  const soundTime = shared || current?.schedule === undefined ? now : undefined;
  useTimerSounds(schedule, soundTime, phase, shared ? "solo" : "usual");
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
          schedule={schedule}
          phase={phase}
          reserveSprintSpace={accountTimer !== undefined}
          words={currentSprintWords(words, schedule, now)}
        />
      )}
      {words !== undefined && <SprintPassage words={words} />}
      {phase !== undefined && announcedElsewhere === false && (
        <PhaseAnnouncement phase={phase} />
      )}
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

"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect, useState } from "react";
import type {
  TimerDurations,
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { SprintWords } from "@/domain/features/timer/sprints.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";
import { isSameSchedule } from "@/shared/features/timer/sprints.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { formatRemaining } from "@/web/features/timer/countdown.ts";
import { TIMER_STAGE_CLASSES } from "@/web/features/timer/timer-classes.ts";
import { TimerHourglass } from "@/web/features/timer/timer-hourglass.tsx";
import { useAccountTimer } from "@/web/features/timer/use-account-timer.ts";
import { rememberDurations } from "@/web/features/timer/use-remembered-durations.ts";
import { currentSprintWords, useSprintWords } from "@/web/features/timer/use-sprint-words.ts";
import { useShownTime, useTimerNow } from "@/web/features/timer/use-timer-now.ts";
import { useTimerSounds } from "@/web/features/timer/use-timer-sounds.ts";
import { signedWords } from "@/web/shared/utils/signed-words.ts";

const FACE_CLASSES =
  "@container grid min-h-(--timer-face-height) w-timer-face grid-cols-timer-face place-items-center gap-2.5 p-(--timer-face-padding) timer-in-panel:gap-0";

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
  const t = useTranslations();
  let next = t("timer.nextWithMinutes", {
    label: t("timer.next", { phase: t("timer.phases.break") }),
    minutes: schedule.breakMinutes,
  });
  if (phase.kind === "break") {
    next = t("timer.nextWithMinutes", {
      label: t("timer.next", { phase: t("timer.phases.work") }),
      minutes: schedule.workMinutes,
    });
  }
  let sprint: string | undefined;
  if (words !== undefined) {
    sprint = t("timer.sprintWords", {
      signed: signedWords(words),
      count: Math.abs(words),
    });
    if (phase.kind === "work") {
      sprint = t("timer.thisSprint", {
        signed: signedWords(words),
        count: Math.abs(words),
      });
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
            {t(`timer.phases.${phase.kind}`)}
          </h2>
          <p
            aria-label={t("timer.remainingLabel")}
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

function SprintPassage({ words }: { readonly words: SprintWords }): JSX.Element | null {
  const t = useTranslations();
  const today = words.sprints.filter(({ writtenToday }) => writtenToday);
  if (today.length === 0) {
    return null;
  }
  // react-doctor-disable-next-line react-doctor/js-hoist-intl -- React Compiler keeps it while the time zone stays the same
  const time = new Intl.DateTimeFormat("en", {
    timeZone: words.timeZone,
    hour: "numeric",
    minute: "numeric",
  });
  return (
    <section
      className="w-full max-w-80 border-t border-line-soft pt-3 text-sm tabular-nums"
      aria-label={t("timer.sprintsToday")}
    >
      <Heading as="h3" size="group">
        {t("timer.sprintsToday")}
      </Heading>
      <ol>
        {today.map(({ startMs, schedule, words: total }) => (
          <li
            className="flex flex-wrap justify-between gap-2 border-b border-line-row py-1"
            key={`${schedule.startMs}/${schedule.workMinutes}/${schedule.breakMinutes}/${startMs}`}
          >
            <time dateTime={new Date(startMs).toISOString()}>{time.format(startMs)}</time>
            <span>
              {t("timer.sprintWords", {
                signed: signedWords(total),
                count: Math.abs(total),
              })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PhaseAnnouncement({ phase }: { readonly phase: TimerPhase }): JSX.Element {
  const t = useTranslations();
  // react-doctor-disable-next-line react-doctor/no-derived-useState -- only later phases are announced
  const [firstStartMs] = useState(phase.startMs);
  return (
    <p className="sr-only" role="status">
      {phase.startMs !== firstStartMs &&
        t("timer.phaseStarted", { phase: t(`timer.phases.${phase.kind}`) })}
    </p>
  );
}

function TimerDisplay({
  schedule,
  renderedAt,
  goalId,
  shared = false,
  announcedElsewhere = false,
}: {
  readonly schedule: TimerSchedule;
  /** When the server rendered the page. */
  readonly renderedAt?: number | undefined;
  readonly shared?: boolean;
  readonly announcedElsewhere?: boolean;
  readonly goalId?: GoalId | undefined;
}): JSX.Element {
  const t = useTranslations();
  const current = useAccountTimer();
  const accountTimer: typeof current =
    shared === false &&
    current?.schedule !== undefined &&
    isSameSchedule(current.schedule, schedule)
      ? current
      : undefined;
  const timer = useTimerNow(schedule);
  const now = timer?.now;
  const phase = timer?.phase;
  const shownPhase = useShownTime(schedule, timer, renderedAt)?.phase;
  const soundTime = shared || current?.schedule === undefined ? now : undefined;
  useTimerSounds(schedule, soundTime, phase, shared ? "solo" : "usual");
  const words = useSprintWords(accountTimer?.account, accountTimer?.history, goalId);
  const { workMinutes, breakMinutes } = schedule;

  useEffect(() => {
    if (shared === false) {
      rememberDurations({ workMinutes, breakMinutes });
    }
  }, [shared, workMinutes, breakMinutes]);

  return (
    <section
      aria-label={t("timer.displayLabel")}
      className={TIMER_STAGE_CLASSES}
      data-timer-stage=""
    >
      {shownPhase === undefined && <div aria-hidden="true" className={FACE_CLASSES} />}
      {shownPhase !== undefined && (
        <TimerFace
          schedule={schedule}
          phase={shownPhase}
          reserveSprintSpace={accountTimer !== undefined}
          words={currentSprintWords(words, schedule, now)}
        />
      )}
      {words !== undefined && <SprintPassage words={words} />}
      {phase !== undefined && announcedElsewhere === false && <PhaseAnnouncement phase={phase} />}
    </section>
  );
}

function InvalidTimer(): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={4} align="start">
      <Heading>{t("timer.invalidHeading")}</Heading>
      <Notice>{t("timer.invalid")}</Notice>
    </Stack>
  );
}

export { InvalidTimer, PhaseAnnouncement, TimerDisplay, TimerFace };

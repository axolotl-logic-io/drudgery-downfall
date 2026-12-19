"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type JSX, useCallback, useId, useTransition } from "react";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import { TimerDurationFields } from "@/client/features/timer/timer-duration-fields.tsx";
import { useTimerDurationFields } from "@/client/features/timer/use-timer-duration-fields.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { useSettling } from "@/client/shared/use-hydrated.ts";
import { systemNowMs } from "@/shared/domain/clock.ts";
import {
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_PATH,
} from "@/shared/domain/routes.ts";
import {
  GLOBAL_START_MS,
  TIMER_SETUP_PATH,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { currentTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { timerPath } from "@/shared/presentation/timer/timer-path.ts";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { FieldHint } from "@/shared/presentation/ui/field-hint.tsx";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";

function TimerSetup({
  clock = systemNowMs,
}: {
  readonly clock?: () => number;
}): JSX.Element {
  const router = useRouter();
  const timer = useAccountTimer();
  const [starting, startTimer] = useTransition();
  const open = useCallback(
    (schedule: TimerSchedule): void => {
      if (timer === undefined) {
        if (schedule.startMs === GLOBAL_START_MS) {
          router.push(timerPath(schedule));
        }
        return;
      }
      startTimer(async () => {
        const saved = await timer.start(schedule);
        if (saved !== undefined) {
          router.push(currentTimerPath(timer.account, saved));
        }
      });
    },
    [router, timer],
  );
  let start: ((schedule: TimerSchedule) => void) | undefined;
  if (timer !== undefined) {
    start = open;
  }
  return (
    <Card as="div" aria-busy={starting}>
      <TimerSettings
        onStart={start}
        onJoinGlobal={open}
        clock={clock}
        schedule={timer?.schedule}
      />
    </Card>
  );
}

function TimerSettings({
  clock = systemNowMs,
  onStart,
  onJoinGlobal,
  schedule,
}: {
  readonly clock?: () => number;
  readonly onStart: ((schedule: TimerSchedule) => void) | undefined;
  readonly onJoinGlobal?: (schedule: TimerSchedule) => void;
  readonly schedule?: TimerSchedule | undefined;
}): JSX.Element {
  const { durations, work, rest } = useTimerDurationFields(schedule);
  const settling = useSettling();
  const startHintId = useId();
  const globalHintId = useId();

  const start = useCallback((): void => {
    if (durations !== undefined) {
      onStart?.({ ...durations, startMs: clock() });
    }
  }, [durations, clock, onStart]);
  const joinGlobal = useCallback((): void => {
    if (durations !== undefined) {
      onJoinGlobal?.({ ...durations, startMs: GLOBAL_START_MS });
    }
  }, [durations, onJoinGlobal]);

  let fieldLayout = "grid gap-4";
  if (onJoinGlobal !== undefined) {
    fieldLayout += " sm:grid-cols-2";
  }
  if (onJoinGlobal === undefined) {
    let label: string = TIMER_COPY.start;
    if (schedule !== undefined) {
      label = TIMER_COPY.startAgain;
    }
    return (
      <div className="flex flex-col gap-3">
        <div className={fieldLayout}>
          <TimerDurationFields work={work} rest={rest} />
        </div>
        <Button disabled={durations === undefined} onClick={start}>
          {label}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5" data-settling={settling}>
      <div className={fieldLayout}>
        <TimerDurationFields work={work} rest={rest} />
      </div>
      <FolioDivider />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          {onStart === undefined && (
            <Link
              href={`${SIGN_IN_PATH}?${SIGN_IN_DESTINATION_PARAMETER}=${TIMER_SETUP_PATH}`}
              {...buttonAppearance({})}
            >
              {TIMER_COPY.signInToStart}
            </Link>
          )}
          {onStart !== undefined && (
            <>
              <Button
                aria-describedby={startHintId}
                disabled={durations === undefined}
                onClick={start}
              >
                {TIMER_COPY.start}
              </Button>
              <FieldHint id={startHintId}>{TIMER_COPY.startHint}</FieldHint>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Button
            aria-describedby={globalHintId}
            disabled={durations === undefined}
            onClick={joinGlobal}
            variant="secondary"
          >
            {TIMER_COPY.joinGlobal}
          </Button>
          <FieldHint id={globalHintId}>{TIMER_COPY.joinGlobalHint}</FieldHint>
        </div>
      </div>
    </div>
  );
}

export { TimerSettings, TimerSetup };

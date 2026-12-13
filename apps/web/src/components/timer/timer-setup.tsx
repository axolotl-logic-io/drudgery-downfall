"use client";

import { useRouter } from "next/navigation";
import { type JSX, useCallback, useId, useTransition } from "react";
import { systemNowMs } from "@/clock.ts";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { useTimerDurationFields } from "@/components/timer/use-timer-duration-fields.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card } from "@/components/ui/card.tsx";
import { FieldHint } from "@/components/ui/field-hint.tsx";
import { FolioDivider } from "@/components/ui/folio-divider.tsx";
import { useSettling } from "@/components/use-hydrated.ts";
import {
  GLOBAL_START_MS,
  TIMER_PATH,
  type TimerSchedule,
  timerPath,
} from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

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
        router.push(timerPath(schedule));
        return;
      }
      startTimer(async () => {
        const saved = await timer.start(schedule);
        if (saved !== undefined) {
          router.push(TIMER_PATH);
        }
      });
    },
    [router, timer],
  );
  return (
    <Card as="div" aria-busy={starting}>
      <TimerSettings
        onStart={open}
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
  readonly onStart: (schedule: TimerSchedule) => void;
  readonly onJoinGlobal?: (schedule: TimerSchedule) => void;
  readonly schedule?: TimerSchedule | undefined;
}): JSX.Element {
  const { durations, fields } = useTimerDurationFields(schedule);
  const settling = useSettling();
  const startHintId = useId();
  const globalHintId = useId();

  const start = useCallback((): void => {
    if (durations !== undefined) {
      onStart({ ...durations, startMs: clock() });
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
        <div className={fieldLayout}>{fields}</div>
        <Button disabled={durations === undefined} onClick={start}>
          {label}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5" data-settling={settling}>
      <div className={fieldLayout}>{fields}</div>
      <FolioDivider />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Button
            aria-describedby={startHintId}
            disabled={durations === undefined}
            onClick={start}
          >
            {TIMER_COPY.start}
          </Button>
          <FieldHint id={startHintId}>{TIMER_COPY.startHint}</FieldHint>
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

"use client";

import { type JSX, useCallback } from "react";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import { CopyTimerUrl } from "@/client/features/timer/copy-timer-url.tsx";
import {
  startBrowserTimer,
  usePanelSchedule,
} from "@/client/features/timer/panel-schedule.ts";
import { StreamUrlGenerator } from "@/client/features/timer/stream-url-generator.tsx";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { useTimerDurationFields } from "@/client/features/timer/use-timer-duration-fields.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { NativeSelectField } from "@/client/shared/ui/field.tsx";
import { systemNowMs } from "@/shared/domain/clock.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  PanelLabel,
  PanelRows,
} from "@/shared/presentation/ui/panel-section.tsx";

// Work and break lengths, and a button that starts a schedule of them now.
function TimerSettings({
  clock = systemNowMs,
  onStart,
  schedule,
}: {
  readonly clock?: (() => number) | undefined;
  readonly onStart: (schedule: TimerSchedule) => void;
  readonly schedule?: TimerSchedule | undefined;
}): JSX.Element {
  const { durations, work, rest } = useTimerDurationFields(schedule);
  const start = useCallback((): void => {
    onStart({ ...durations, startMs: clock() });
  }, [durations, clock, onStart]);
  let label: string = TIMER_COPY.start;
  if (schedule !== undefined) {
    label = TIMER_COPY.startAgain;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
      <Button onClick={start}>{label}</Button>
    </div>
  );
}

// The Timer panel's contents: the current timer, its controls, and, for a
// signed-in user, a stream URL and a link to copy that follow it.
function PanelTimer({
  clock,
  questId,
}: {
  readonly clock?: () => number;
  readonly questId?: GrimoireId;
} = {}): JSX.Element {
  const timer = useAccountTimer();
  const schedule = usePanelSchedule();
  const start = useCallback(
    (next: TimerSchedule): void => {
      if (timer === undefined) {
        startBrowserTimer(next);
        return;
      }
      reportAsyncEventFailure(timer.start(next));
    },
    [timer],
  );
  return (
    <div
      data-panel-timer=""
      className="grid min-w-0 gap-3 [:is([data-side-panel-heading])+&]:mt-3"
    >
      {schedule !== undefined && (
        <TimerDisplay
          schedule={schedule}
          showNextDuration={true}
          questId={questId}
        />
      )}
      <TimerSettings clock={clock} onStart={start} schedule={schedule} />
      {timer !== undefined && (
        <div className="flex min-w-0 flex-col">
          <PanelLabel>{TIMER_COPY.share}</PanelLabel>
          <PanelRows>
            <StreamUrlGenerator account={timer.account} schedule={schedule} />
            <CopyTimerUrl account={timer.account} />
          </PanelRows>
        </div>
      )}
    </div>
  );
}

export { PanelTimer };

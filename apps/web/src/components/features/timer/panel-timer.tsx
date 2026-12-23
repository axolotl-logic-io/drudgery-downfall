"use client";

import { type JSX, useCallback } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { NativeSelectField } from "@/components/base/field.tsx";
import { PanelLabel, PanelRows } from "@/components/base/panel-section.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { CopyTimerUrl } from "@/components/features/timer/copy-timer-url.tsx";
import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import {
  startBrowserTimer,
  usePanelSchedule,
} from "@/hooks/features/timer/use-panel-schedule.ts";
import { useTimerDurationFields } from "@/hooks/features/timer/use-timer-duration-fields.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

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
    <Stack gap={3}>
      <div className="grid gap-4">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
      <Button onClick={start}>{label}</Button>
    </Stack>
  );
}

// The Timer panel's contents: the current timer, its controls, and, for a
// signed-in user, an OBS URL and a link to copy that follow it.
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
            <ObsUrlGenerator account={timer.account} schedule={schedule} />
            <CopyTimerUrl account={timer.account} />
          </PanelRows>
        </div>
      )}
    </div>
  );
}

export { PanelTimer };

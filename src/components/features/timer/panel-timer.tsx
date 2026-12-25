"use client";

import { type JSX, useCallback, useTransition } from "react";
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
  stopBrowserTimer,
  usePanelSchedule,
} from "@/hooks/features/timer/use-panel-schedule.ts";
import { useTimerDurationFields } from "@/hooks/features/timer/use-timer-duration-fields.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

// Work and break lengths, a button that starts a schedule of them now, and
// one that stops the running schedule. A button is busy until its change
// settles, and the other one waits for it.
function TimerSettings({
  clock = systemNowMs,
  onStart,
  onStop,
  schedule,
}: {
  readonly clock?: (() => number) | undefined;
  readonly onStart: (schedule: TimerSchedule) => Promise<unknown>;
  readonly onStop: () => Promise<unknown>;
  readonly schedule?: TimerSchedule | undefined;
}): JSX.Element {
  const { durations, work, rest } = useTimerDurationFields(schedule);
  const [isStarting, startSaving] = useTransition();
  const [isStopping, startStopping] = useTransition();
  const busy = isStarting || isStopping;
  const start = useCallback((): void => {
    const next = { ...durations, startMs: clock() };
    startSaving(async () => {
      await onStart(next);
    });
  }, [durations, clock, onStart]);
  const stop = useCallback((): void => {
    startStopping(async () => {
      await onStop();
    });
  }, [onStop]);
  const label: string =
    schedule === undefined ? TIMER_COPY.start : TIMER_COPY.startAgain;
  return (
    <Stack gap={3}>
      <div className="grid gap-4">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
      <Button busy={isStarting} disabled={busy} onClick={start}>
        {label}
      </Button>
      {schedule !== undefined && (
        <Button
          variant="secondary"
          busy={isStopping}
          disabled={busy}
          onClick={stop}
        >
          {TIMER_COPY.stop}
        </Button>
      )}
    </Stack>
  );
}

// The Timer panel's contents: the current timer, its controls, and, for a
// signed-in user, an OBS URL and a link to copy that follow it.
function PanelTimer({
  clock,
  grimoireId,
}: {
  readonly clock?: () => number;
  readonly grimoireId?: GrimoireId;
} = {}): JSX.Element {
  const timer = useAccountTimer();
  const schedule = usePanelSchedule();
  const start = useCallback(
    async (next: TimerSchedule): Promise<void> => {
      if (timer === undefined) {
        startBrowserTimer(next);
        return;
      }
      await timer.start(next);
    },
    [timer],
  );
  const stop = useCallback(async (): Promise<void> => {
    if (timer === undefined) {
      stopBrowserTimer();
      return;
    }
    await timer.stop();
  }, [timer]);
  return (
    <div
      data-panel-timer=""
      className="grid min-w-0 gap-3 [:is([data-side-panel-heading])+&]:mt-3"
    >
      {schedule !== undefined && (
        <TimerDisplay schedule={schedule} grimoireId={grimoireId} />
      )}
      <TimerSettings
        clock={clock}
        onStart={start}
        onStop={stop}
        schedule={schedule}
      />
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

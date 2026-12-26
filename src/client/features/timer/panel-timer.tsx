"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, useCallback, useTransition } from "react";
import { Button } from "@/client/base/button.tsx";
import { NativeSelectField } from "@/client/base/field.tsx";
import { PanelLabel, PanelRows } from "@/client/base/panel-section.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { CopyTimerUrl } from "@/client/features/timer/copy-timer-url.tsx";
import { ObsUrlGenerator } from "@/client/features/timer/obs-url-generator.tsx";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { useAccountTimer } from "@/client/features/timer/use-account-timer.ts";
import {
  startBrowserTimer,
  stopBrowserTimer,
  usePanelSchedule,
} from "@/client/features/timer/use-panel-schedule.ts";
import { useTimerDurationFields } from "@/client/features/timer/use-timer-duration-fields.ts";
import { sharedTimerPath } from "@/client/shared/features/timer/shared-timer-path.ts";
import { useIsWideScreen } from "@/client/shared/use-wide-screen.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

function TimerSettings({
  onStart,
  onStop,
  schedule,
}: {
  readonly onStart: (durations: TimerDurations) => Promise<unknown>;
  readonly onStop: () => Promise<unknown>;
  readonly schedule?: TimerSchedule | undefined;
}): JSX.Element {
  const t = useTranslations();
  const { durations, work, rest } = useTimerDurationFields(schedule);
  const [isStarting, startSaving] = useTransition();
  const [isStopping, startStopping] = useTransition();
  const start = useCallback((): void => {
    startSaving(async () => {
      await onStart(durations);
    });
  }, [durations, onStart]);
  const stop = useCallback((): void => {
    startStopping(async () => {
      await onStop();
    });
  }, [onStop]);
  const label: string =
    schedule === undefined ? t("timer.start") : t("timer.startAgain");
  return (
    <Stack gap={3}>
      <div className="grid gap-4">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
      <Button busy={isStarting} disabled={isStopping} onClick={start}>
        {label}
      </Button>
      {schedule !== undefined && (
        <Button
          variant="secondary"
          busy={isStopping}
          disabled={isStarting}
          onClick={stop}
        >
          {t("timer.stop")}
        </Button>
      )}
    </Stack>
  );
}

function PanelTimer({
  grimoireId,
}: {
  readonly grimoireId?: GrimoireId | undefined;
}): JSX.Element {
  const t = useTranslations();
  const timer = useAccountTimer();
  const schedule = usePanelSchedule();
  const pathname = usePathname();
  const isBesidePage = useIsWideScreen();
  const isOnTimerPage =
    pathname === TIMER_PATH ||
    (timer !== undefined && pathname === sharedTimerPath(timer.account));
  const start = useCallback(
    async (durations: TimerDurations): Promise<void> => {
      if (timer === undefined) {
        startBrowserTimer(durations);
        return;
      }
      await timer.start(durations);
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
        <TimerDisplay
          schedule={schedule}
          grimoireId={grimoireId}
          announcedElsewhere={isBesidePage && isOnTimerPage}
        />
      )}
      <TimerSettings onStart={start} onStop={stop} schedule={schedule} />
      {timer !== undefined && (
        <div className="flex min-w-0 flex-col">
          <PanelLabel>{t("timer.share")}</PanelLabel>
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

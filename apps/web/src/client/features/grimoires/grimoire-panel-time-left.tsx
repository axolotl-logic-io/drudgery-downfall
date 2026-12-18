"use client";

import { type JSX, useCallback } from "react";
import { selectGrimoirePanelTab } from "@/client/features/grimoires/grimoire-panel-tab.ts";
import { usePanelSchedule } from "@/client/features/timer/panel-schedule.ts";
import { useTimerNow } from "@/client/features/timer/use-timer-now.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { systemNowMs } from "@/shared/domain/clock.ts";
import {
  formatRemaining,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import { GRIMOIRE_PANEL_COPY } from "@/shared/presentation/copy/grimoire-sidebar.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

function RunningTimeLeft({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element | null {
  const phase = useTimerNow(schedule, systemNowMs)?.phase;
  const showTimer = useCallback((): void => {
    selectGrimoirePanelTab("timer");
  }, []);
  if (phase === undefined || phase.kind === "not-started") {
    return null;
  }
  const left = formatRemaining(phase.remainingMs);
  return (
    <Button
      aria-label={GRIMOIRE_PANEL_COPY.timeLeft(
        TIMER_COPY.phase(phase.kind),
        left,
      )}
      variant="link"
      icon="hourglass"
      className="me-(--header-gutter) self-end tabular-nums"
      onClick={showTimer}
    >
      {left}
    </Button>
  );
}

// The time left in the quest's running Timer, as a button to the Timer tab.
function GrimoirePanelTimeLeft(): JSX.Element | null {
  const schedule = usePanelSchedule();
  if (schedule === undefined) {
    return null;
  }
  return <RunningTimeLeft schedule={schedule} />;
}

export { GrimoirePanelTimeLeft };

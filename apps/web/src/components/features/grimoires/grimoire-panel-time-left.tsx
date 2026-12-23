"use client";

import { type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { formatRemaining } from "@/components/features/timer/countdown.ts";
import { GRIMOIRE_PANEL_COPY } from "@/copy/features/grimoires/grimoire-sidebar.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { selectGrimoirePanelTab } from "@/hooks/features/grimoires/use-grimoire-panel-tab.ts";
import { usePanelSchedule } from "@/hooks/features/timer/use-panel-schedule.ts";
import { useTimerNow } from "@/hooks/features/timer/use-timer-now.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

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

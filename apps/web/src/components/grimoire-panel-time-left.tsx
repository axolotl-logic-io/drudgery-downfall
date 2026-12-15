"use client";

import { type JSX, useCallback } from "react";
import { systemNowMs } from "@/clock.ts";
import { selectGrimoirePanelTab } from "@/components/grimoire-panel-tab.ts";
import { usePanelSchedule } from "@/components/timer/panel-schedule.ts";
import { useTimerNow } from "@/components/timer/use-timer-now.ts";
import { Icon } from "@/components/ui/icon.tsx";
import { formatRemaining, type TimerSchedule } from "@/timer/schedule.ts";
import { GRIMOIRE_PANEL_COPY } from "@/ui/copy/grimoire-sidebar.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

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
    <button
      aria-label={GRIMOIRE_PANEL_COPY.timeLeft(
        TIMER_COPY.phase(phase.kind),
        left,
      )}
      className="me-(--header-gutter) inline-flex min-h-(--target-size) shrink-0 items-center gap-1.5 self-end rounded-control px-2 font-heading font-semibold text-muted tabular-nums hover:text-foreground"
      onClick={showTimer}
      type="button"
    >
      <Icon name="hourglass" />
      {left}
    </button>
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

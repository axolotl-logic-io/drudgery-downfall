"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { formatRemaining } from "@/components/features/timer/countdown.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { selectEssayPanelTab } from "@/hooks/features/essays/use-essay-panel-tab.ts";
import { usePanelSchedule } from "@/hooks/features/timer/use-panel-schedule.ts";
import { useTimerNow } from "@/hooks/features/timer/use-timer-now.ts";

function RunningTimeLeft({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element | null {
  const t = useTranslations();
  const phase = useTimerNow(schedule)?.phase;
  function showTimer(): void {
    selectEssayPanelTab("timer");
  }
  if (phase === undefined) {
    return null;
  }
  const left = formatRemaining(phase.remainingMs);
  return (
    <Button
      aria-label={t("essayPanel.timeLeft", {
        phase: t(`timer.phases.${phase.kind}`),
        left,
      })}
      variant="link"
      icon="hourglass"
      className="me-header-gutter self-end tabular-nums"
      onClick={showTimer}
    >
      {left}
    </Button>
  );
}

function EssayPanelTimeLeft(): JSX.Element | null {
  const schedule = usePanelSchedule();
  if (schedule === undefined) {
    return null;
  }
  return <RunningTimeLeft schedule={schedule} />;
}

export { EssayPanelTimeLeft };

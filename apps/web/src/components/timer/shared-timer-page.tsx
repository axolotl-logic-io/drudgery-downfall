"use client";

import { type JSX, useCallback, useState } from "react";
import { TimerDisplay } from "@/components/timer/timer-display.tsx";
import { TimerPageBody } from "@/components/timer/timer-page-body.tsx";
import { useTimerSync } from "@/components/timer/use-timer-sync.ts";
import { Notice } from "@/components/ui/form-message.tsx";
import type { UserId } from "@/ids.ts";
import type { ThemeMode } from "@/themes/themes.ts";
import { TimerLinkTheme } from "@/themes/timer-link-theme.tsx";
import { SCHEDULE, type TimerSchedule } from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

const SHARED_SCHEDULE = SCHEDULE.nullable();

function SharedTimerPage({
  account,
  initial,
  theme,
}: {
  readonly account: UserId;
  readonly initial: TimerSchedule | null;
  readonly theme: ThemeMode | undefined;
}): JSX.Element {
  const [received, setReceived] = useState<TimerSchedule | null>();
  const accept = useCallback((data: unknown): void => {
    const update = SHARED_SCHEDULE.safeParse(data);
    if (update.success) {
      setReceived(update.data);
    }
  }, []);
  useTimerSync(`/api/timer/${account}`, accept);

  let schedule = initial;
  if (received !== undefined) {
    schedule = received;
  }
  return (
    <TimerPageBody running={schedule !== null}>
      {theme !== undefined && <TimerLinkTheme mode={theme} />}
      {schedule === null && <Notice>{TIMER_COPY.sharedWaiting}</Notice>}
      {schedule !== null && (
        <TimerDisplay
          schedule={schedule}
          shared={true}
          showNextDuration={true}
        />
      )}
    </TimerPageBody>
  );
}

export { SharedTimerPage };

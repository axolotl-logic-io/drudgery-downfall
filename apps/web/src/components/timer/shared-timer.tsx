"use client";

import { type JSX, useCallback, useState } from "react";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { TimerDisplay } from "@/components/timer/timer-display.tsx";
import { TimerLayout } from "@/components/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/timer/timer-side-panel.tsx";
import { useTimerSync } from "@/components/timer/use-timer-sync.ts";
import { Notice } from "@/components/ui/form-message.tsx";
import type { UserId } from "@/ids.ts";
import type { Theme } from "@/themes/themes.ts";
import { TimerLinkTheme } from "@/themes/timer-link-theme.tsx";
import { SCHEDULE, type TimerSchedule } from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

const SHARED_SCHEDULE = SCHEDULE.nullable();

function SharedTimer({
  account,
  initial,
  theme,
  focus = false,
}: {
  readonly account: UserId;
  readonly initial: TimerSchedule | null;
  readonly theme: Theme | undefined;
  readonly focus?: boolean;
}): JSX.Element {
  const [received, setReceived] = useState<TimerSchedule | null>();
  const accept = useCallback((data: unknown): void => {
    const update = SHARED_SCHEDULE.safeParse(data);
    if (update.success) {
      setReceived(update.data);
    }
  }, []);
  const current = useAccountTimer();
  const ownTimer = current?.account === account;
  let endpoint: string | undefined;
  if (!ownTimer) {
    endpoint = `/api/timer/${account}`;
  }
  useTimerSync(endpoint, accept);

  let schedule = initial;
  if (received !== undefined) {
    schedule = received;
  }
  if (ownTimer) {
    schedule = current.schedule ?? null;
  }
  return (
    <>
      <TimerLayout running={schedule !== null} focus={focus}>
        {theme !== undefined && <TimerLinkTheme theme={theme} />}
        {schedule === null && <Notice>{TIMER_COPY.sharedWaiting}</Notice>}
        {schedule !== null && (
          <TimerDisplay
            schedule={schedule}
            shared={!ownTimer}
            showNextDuration={true}
          />
        )}
      </TimerLayout>
      {focus === true && <TimerSidePanel kind="site-timer" />}
    </>
  );
}

export { SharedTimer };

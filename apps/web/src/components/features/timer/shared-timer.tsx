"use client";

import { type JSX, useCallback, useState } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import type { Theme } from "@/components/features/appearance/themes.ts";
import { TimerLinkTheme } from "@/components/features/appearance/timer-link-theme.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import {
  SCHEDULE,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import { useTimerSync } from "@/hooks/features/timer/use-timer-sync.ts";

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
  const isOwnTimer = current?.account === account;
  let endpoint: string | undefined;
  if (!isOwnTimer) {
    endpoint = `/api/timer/${account}`;
  }
  useTimerSync(endpoint, accept);

  let schedule = initial;
  if (received !== undefined) {
    schedule = received;
  }
  if (isOwnTimer) {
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
            shared={!isOwnTimer}
            showNextDuration={true}
          />
        )}
      </TimerLayout>
      {focus === true && <TimerSidePanel />}
    </>
  );
}

export { SharedTimer };

"use client";

import { type JSX, useCallback, useState } from "react";
import { TimerLinkTheme } from "@/client/features/appearance/timer-link-theme.tsx";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import { useTimerSync } from "@/client/features/timer/use-timer-sync.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import {
  SCHEDULE,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import type { Theme } from "@/shared/presentation/themes/themes.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";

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

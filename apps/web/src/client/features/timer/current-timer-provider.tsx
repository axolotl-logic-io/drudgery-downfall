"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import { startCurrentTimerAction } from "@/actions/timer/current-timer-actions.ts";
import { TimerContext } from "@/client/hooks/use-account-timer.ts";
import { useNotification } from "@/client/hooks/use-notification.ts";
import { useTimerNow } from "@/client/hooks/use-timer-now.ts";
import { useTimerSounds } from "@/client/hooks/use-timer-sounds.ts";
import { useTimerSync } from "@/client/hooks/use-timer-sync.ts";
import type { CurrentTimer, TimerSchedule } from "@/shared/contracts/timer.ts";
import { systemNowMs } from "@/shared/domain/clock.ts";
import { USER_ID, type UserId } from "@/shared/domain/ids.ts";
import { CURRENT_TIMER } from "@/shared/domain/timer/current-timer.ts";
import { GLOBAL_START_MS } from "@/shared/domain/timer/schedule.ts";
import { activeTimer } from "@/shared/domain/timer/sprints.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

const TIMER_RESPONSE = z.object({ account: USER_ID, timer: CURRENT_TIMER });

function TimerSounds({ schedule }: { readonly schedule: TimerSchedule }): null {
  const time = useTimerNow(schedule, systemNowMs);
  useTimerSounds(schedule, time?.now, time?.phase);
  return null;
}

function CurrentTimerProvider({
  account,
  initial,
  children,
}: {
  readonly account: UserId;
  readonly initial: CurrentTimer;
  readonly children: ReactNode;
}): JSX.Element {
  const [received, setReceived] = useState(initial);
  const notify = useNotification();
  const accept = useCallback((next: CurrentTimer): void => {
    setReceived((previous) => {
      if (previous.revision >= next.revision) {
        return previous;
      }
      return next;
    });
  }, []);
  const receive = useCallback(
    (data: unknown): void => {
      const update = TIMER_RESPONSE.safeParse(data).data;
      if (update?.account === account) {
        accept(update.timer);
      }
    },
    [account, accept],
  );

  const start = useCallback(
    async (next: TimerSchedule): Promise<TimerSchedule | undefined> => {
      try {
        const saved = await startCurrentTimerAction({
          account,
          durations: next,
          global: next.startMs === GLOBAL_START_MS,
        });
        if (saved !== undefined) {
          accept(saved);
          return activeTimer(saved.history);
        }
      } catch {
        // Keep the current timer on a failed start.
      }
      notify(TIMER_COPY.startFailed, { error: true });
      return undefined;
    },
    [account, accept, notify],
  );

  let { history } = initial;
  if (received.revision > initial.revision) {
    ({ history } = received);
  }
  const schedule = activeTimer(history);
  useTimerSync("/api/timer", receive, schedule !== undefined);
  const value = useMemo(
    () => ({ account, schedule, history, start }),
    [account, schedule, history, start],
  );
  return (
    <TimerContext value={value}>
      {schedule !== undefined && <TimerSounds schedule={schedule} />}
      {children}
    </TimerContext>
  );
}

export { CurrentTimerProvider };

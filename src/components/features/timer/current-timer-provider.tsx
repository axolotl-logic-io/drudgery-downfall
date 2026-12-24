"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import { startCurrentTimerAction } from "@/actions/features/timer/current-timer-actions.ts";
import { GLOBAL_START_MS } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
} from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import { useTimerNow } from "@/hooks/features/timer/use-timer-now.ts";
import { useTimerSounds } from "@/hooks/features/timer/use-timer-sounds.ts";
import { useTimerSync } from "@/hooks/features/timer/use-timer-sync.ts";
import { answer } from "@/hooks/shared/answer.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { activeTimer } from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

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
      const result = await answer(
        () =>
          startCurrentTimerAction({
            account,
            durations: next,
            global: next.startMs === GLOBAL_START_MS,
          }),
        TIMER_COPY.startFailed,
      );
      if (result.kind === "problem") {
        // The current timer keeps running.
        notify(result.text, { error: true });
        return undefined;
      }
      accept(result.timer);
      return activeTimer(result.timer.history);
    },
    [account, accept, notify],
  );

  let { history } = initial;
  // At the same revision, keep the history object that is already shown, so
  // its sprint words stay.
  if (received.revision >= initial.revision) {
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

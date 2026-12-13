"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import { startCurrentTimerAction } from "@/actions/timer/current-timer-actions.ts";
import { systemNowMs } from "@/clock.ts";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { useNotification } from "@/components/ui/use-notification.ts";
import { USER_ID, type UserId } from "@/ids.ts";
import type { CurrentTimer, TimerSchedule } from "@/shared/contracts/timer.ts";
import { CURRENT_TIMER } from "@/timer/current-timer.ts";
import { GLOBAL_START_MS } from "@/timer/schedule.ts";
import { activeTimer } from "@/timer/sprints.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";
import { TimerContext } from "./account-timer-context.ts";
import { useTimerNow } from "./use-timer-now.ts";
import { useTimerSounds } from "./use-timer-sounds.ts";

const SYNC_INTERVAL_MS = 5000;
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
  useEffect(() => {
    const request = new AbortController();
    let pending = false;
    async function refresh(): Promise<void> {
      if (pending) {
        return;
      }
      pending = true;
      try {
        const response = await fetch("/api/timer", { signal: request.signal });
        if (!response.ok) {
          return;
        }
        const update = TIMER_RESPONSE.safeParse(await response.json()).data;
        if (!request.signal.aborted && update?.account === account) {
          accept(update.timer);
        }
      } catch {
        // Keep showing the last schedule while the device reconnects.
      } finally {
        pending = false;
      }
    }
    function sync(): void {
      reportAsyncEventFailure(refresh());
    }
    const interval = setInterval(sync, SYNC_INTERVAL_MS);
    document.addEventListener("visibilitychange", sync);
    globalThis.addEventListener("focus", sync);
    return (): void => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      globalThis.removeEventListener("focus", sync);
    };
  }, [account, accept]);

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

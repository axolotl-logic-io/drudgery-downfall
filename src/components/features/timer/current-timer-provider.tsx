"use client";

import { usePathname } from "next/navigation";
import {
  type JSX,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
} from "@/domain/features/timer/current-timer.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import { useIsSoundTab } from "@/hooks/features/timer/use-sound-tab.ts";
import { useTimerBroadcast } from "@/hooks/features/timer/use-timer-broadcast.ts";
import { useTimerNow } from "@/hooks/features/timer/use-timer-now.ts";
import {
  useHasSoloTimer,
  useTimerSounds,
} from "@/hooks/features/timer/use-timer-sounds.ts";
import {
  SHARED_SYNC_INTERVAL_MS,
  SYNC_INTERVAL_MS,
  useTimerSync,
} from "@/hooks/features/timer/use-timer-sync.ts";
import { answer } from "@/hooks/shared/answer.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import { activeTimer } from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

const TIMER_RESPONSE = z.object({ account: USER_ID, timer: CURRENT_TIMER });

// Plays the account's timer in one of the site's open tabs. A tab that shows
// another account's timer plays that one, and leaves this one to the others.
function TimerSounds({ schedule }: { readonly schedule: TimerSchedule }): null {
  const time = useTimerNow(schedule, systemNowMs);
  const isSoundTab = useIsSoundTab(!useHasSoloTimer());
  useTimerSounds(
    schedule,
    time?.now,
    time?.phase,
    isSoundTab ? "usual" : "silent",
  );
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
    async (durations: TimerDurations): Promise<void> => {
      const result = await answer(
        () => startCurrentTimerAction({ account, durations }),
        TIMER_COPY.startFailed,
      );
      if (result.kind === "problem") {
        // The current timer keeps running.
        notify(result.text, { error: true });
        return;
      }
      accept(result.timer);
    },
    [account, accept, notify],
  );

  // At the same revision, keep the timer that is already shown, so its sprint
  // words stay.
  const timer = received.revision >= initial.revision ? received : initial;
  const { revision, history } = timer;
  const stop = useCallback(async (): Promise<void> => {
    const result = await answer(
      () => stopCurrentTimerAction({ account, revision }),
      TIMER_COPY.stopFailed,
    );
    if (result.kind === "problem") {
      notify(result.text, { error: true });
      return;
    }
    accept(result.timer);
  }, [account, revision, accept, notify]);

  const schedule = activeTimer(history);
  const isSharedPage = usePathname() === sharedTimerPath(account);
  useTimerSync(
    "/api/timer",
    receive,
    isSharedPage ? SHARED_SYNC_INTERVAL_MS : SYNC_INTERVAL_MS,
  );
  const update = useMemo(() => ({ account, timer }), [account, timer]);
  useTimerBroadcast(update, receive);
  const value = useMemo(
    () => ({ account, schedule, history, start, stop }),
    [account, schedule, history, start, stop],
  );
  return (
    <TimerContext value={value}>
      {schedule !== undefined && <TimerSounds schedule={schedule} />}
      {children}
    </TimerContext>
  );
}

export { CurrentTimerProvider };

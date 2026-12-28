"use client";

import { useTranslations } from "next-intl";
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
import { TimerContext } from "@/client/features/timer/use-account-timer.ts";
import { useIsSoundTab } from "@/client/features/timer/use-sound-tab.ts";
import { useTimerBroadcast } from "@/client/features/timer/use-timer-broadcast.ts";
import { useTimerNow } from "@/client/features/timer/use-timer-now.ts";
import {
  useHasSoloTimer,
  useTimerSounds,
} from "@/client/features/timer/use-timer-sounds.ts";
import {
  fetchTimer,
  useTimerSync,
} from "@/client/features/timer/use-timer-sync.ts";
import { answer } from "@/client/shared/answer.ts";
import {
  useActionStart,
  useNotification,
} from "@/client/shared/use-notification.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
  type SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { activeTimer } from "@/shared/features/timer/sprints.ts";

const TIMER_RESPONSE = z.object({ account: USER_ID, timer: CURRENT_TIMER });

function TimerSounds({ schedule }: { readonly schedule: TimerSchedule }): null {
  const time = useTimerNow(schedule);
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
  const t = useTranslations();
  const [received, setReceived] = useState(initial);
  const notify = useNotification();
  const startAction = useActionStart();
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
      startAction();
      const result = await answer(
        () => startCurrentTimerAction({ account, durations }),
        t("timer.startFailed"),
      );
      if (result.kind === "problem") {
        notify(result.text, { error: true });
        return;
      }
      accept(result.timer);
    },
    [account, accept, notify, startAction, t],
  );

  const timer = received.revision >= initial.revision ? received : initial;
  const { revision, history } = timer;
  const stop = useCallback(async (): Promise<void> => {
    startAction();
    const result = await answer(
      () => stopCurrentTimerAction({ account, revision }),
      t("timer.stopFailed"),
    );
    if (result.kind === "problem") {
      notify(result.text, { error: true });
      return;
    }
    accept(result.timer);
  }, [account, revision, accept, notify, startAction, t]);

  const schedule = activeTimer(history);
  const follow = useCallback(
    async (shared: SharedSchedule, signal: AbortSignal): Promise<void> => {
      if (shared.revision > revision) {
        receive(await fetchTimer("/api/timer", signal));
      }
    },
    [revision, receive],
  );
  useTimerSync(account, follow);
  const update = useMemo(() => ({ account, timer }), [account, timer]);
  useTimerBroadcast(update, receive);
  const value = useMemo(
    () => ({ account, schedule, history, start, stop, follow }),
    [account, schedule, history, start, stop, follow],
  );
  return (
    <TimerContext value={value}>
      {schedule !== undefined && <TimerSounds schedule={schedule} />}
      {children}
    </TimerContext>
  );
}

export { CurrentTimerProvider };

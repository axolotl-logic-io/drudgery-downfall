"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useCallback, useMemo, useState } from "react";
import { z } from "zod";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
  FIGHT_TIMER,
  type FightTimer,
  type SavedTimer,
  type SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { activeTimer } from "@/shared/features/timer/sprints.ts";
import { TimerContext } from "@/web/features/timer/use-account-timer.ts";
import { useIsSoundTab } from "@/web/features/timer/use-sound-tab.ts";
import { useTimerBroadcast } from "@/web/features/timer/use-timer-broadcast.ts";
import { useTimerNow } from "@/web/features/timer/use-timer-now.ts";
import { useHasSoloTimer, useTimerSounds } from "@/web/features/timer/use-timer-sounds.ts";
import { OWN_TIMER_PATH, useFightSync, useTimerSync } from "@/web/features/timer/use-timer-sync.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { fetchJson } from "@/web/shared/use-polled-json.ts";

const TIMER_RESPONSE = z.object({
  account: USER_ID,
  timer: CURRENT_TIMER,
  fight: FIGHT_TIMER.optional(),
});

/** Keeps the newest answer, because a fight can end without a change to the timer. */
function newestFight(
  previous: FightTimer | undefined,
  next: FightTimer | undefined,
): FightTimer | undefined {
  if (next === undefined || (previous !== undefined && previous.readAt >= next.readAt)) {
    return previous;
  }
  const isSameFight = previous?.schedule?.startMs === next.schedule?.startMs;
  return isSameFight && previous !== undefined ? { ...next, schedule: previous.schedule } : next;
}

function TimerSounds({ schedule }: { readonly schedule: TimerSchedule }): null {
  const time = useTimerNow(schedule);
  const isSoundTab = useIsSoundTab(!useHasSoloTimer());
  useTimerSounds(schedule, time?.now, time?.phase, isSoundTab ? "usual" : "silent");
  return null;
}

function CurrentTimerProvider({
  account,
  initial,
  fight: initialFight,
  children,
}: {
  readonly account: UserId;
  readonly initial: CurrentTimer;
  readonly fight?: FightTimer | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [received, setReceived] = useState(initial);
  const [receivedFight, setReceivedFight] = useState(initialFight);
  const { run: runStart } = useAction(t("timer.startFailed"));
  const { run: runStop } = useAction(t("timer.stopFailed"));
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
        setReceivedFight((previous) => newestFight(previous, update.fight));
      }
    },
    [account, accept],
  );

  const start = useCallback(
    async (durations: TimerDurations): Promise<void> => {
      await runStart(() => startCurrentTimerAction({ account, durations }), {
        onSaved: (saved: SavedTimer): void => {
          accept(saved.timer);
        },
      });
    },
    [account, accept, runStart],
  );

  const timer = received.revision >= initial.revision ? received : initial;
  const { revision, history } = timer;
  const stop = useCallback(async (): Promise<void> => {
    await runStop(() => stopCurrentTimerAction({ account, revision }), {
      onSaved: (saved: SavedTimer): void => {
        accept(saved.timer);
      },
    });
  }, [account, revision, accept, runStop]);

  const fight = newestFight(receivedFight, initialFight);
  const fightSchedule = fight?.schedule ?? undefined;
  const followsFight = fightSchedule !== undefined;
  const schedule = fightSchedule ?? activeTimer(history);
  const follow = useCallback(
    async (shared: SharedSchedule, signal: AbortSignal): Promise<void> => {
      if (shared.revision > revision) {
        receive(await fetchJson(OWN_TIMER_PATH, signal));
      }
    },
    [revision, receive],
  );
  useTimerSync(followsFight ? undefined : account, follow);
  useFightSync(followsFight, receive);
  const update = useMemo(() => ({ account, timer, fight }), [account, timer, fight]);
  useTimerBroadcast(update, receive);
  const value = useMemo(
    () => ({ account, schedule, followsFight, history, start, stop, follow }),
    [account, schedule, followsFight, history, start, stop, follow],
  );
  return (
    <TimerContext value={value}>
      {schedule !== undefined && <TimerSounds schedule={schedule} />}
      {children}
    </TimerContext>
  );
}

export { CurrentTimerProvider };

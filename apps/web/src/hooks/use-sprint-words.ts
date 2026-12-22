import { useEffect, useState } from "react";
import { readSprintWordsAction } from "@/actions/timer/sprint-action.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { TimerSchedule } from "@/domain/timer/schedule.ts";
import type { FollowedTimer, SprintWords } from "@/domain/timer/sprints.ts";
import { useSavedWords } from "@/hooks/use-saved-words.ts";
import { sprintStartMs } from "@/shared/rules/timer/schedule.ts";
import { sameSchedule } from "@/shared/rules/timer/sprints.ts";

interface SprintRead {
  readonly account: UserId;
  readonly questId: GrimoireId | undefined;
  readonly history: readonly FollowedTimer[];
  readonly saved: string;
  readonly day: number;
  readonly words: SprintWords | undefined;
}

function useSprintWords(
  account: UserId | undefined,
  history: readonly FollowedTimer[] | undefined,
  questId?: GrimoireId,
): SprintWords | undefined {
  const saved = useSavedWords();
  const [read, setRead] = useState<SprintRead | undefined>(undefined);
  const [day, setDay] = useState(0);
  let words: SprintWords | undefined;
  const matches =
    read !== undefined &&
    read.account === account &&
    read.questId === questId &&
    read.history === history;
  if (matches) {
    ({ words } = read);
  }
  useEffect(() => {
    if (words === undefined) {
      return;
    }
    const timeout = setTimeout(() => {
      setDay((previous) => previous + 1);
    }, words.msUntilNextDay);
    return (): void => {
      clearTimeout(timeout);
    };
  }, [words]);
  useEffect(() => {
    if (
      account === undefined ||
      history === undefined ||
      (matches && read.saved === saved && read.day === day)
    ) {
      return;
    }
    let active = true;
    async function refresh(
      user: UserId,
      timers: readonly FollowedTimer[],
    ): Promise<void> {
      try {
        const answer = await readSprintWordsAction({
          account: user,
          questId,
        });
        if (active) {
          setRead({
            account: user,
            questId,
            history: timers,
            saved,
            day,
            words: answer,
          });
        }
      } catch {
        // A failed read leaves the countdown and previous totals visible.
      }
    }
    refresh(account, history).catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [account, questId, history, saved, day, matches, read]);
  return words;
}

function currentSprintWords(
  words: SprintWords | undefined,
  schedule: TimerSchedule,
  now: number | undefined,
): number | undefined {
  if (words === undefined || now === undefined) {
    return undefined;
  }
  const start = sprintStartMs(schedule, now);
  return (
    words.sprints.find(
      ({ startMs, schedule: followed }) =>
        startMs === start && sameSchedule(followed, schedule),
    )?.words ?? 0
  );
}

export { currentSprintWords, useSprintWords };

import { useEffect, useState } from "react";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type {
  FollowedTimer,
  SprintWords,
} from "@/domain/features/timer/sprints.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { useSavedWords } from "@/hooks/features/essays/use-saved-words.ts";
import { sprintStartMs } from "@/util/features/timer/schedule.ts";
import { isSameSchedule } from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

interface SprintRead {
  readonly account: UserId;
  readonly grimoireId: GrimoireId | undefined;
  readonly history: readonly FollowedTimer[];
  readonly saved: string;
  readonly day: number;
  readonly words: SprintWords | undefined;
  // When the day the words are for ends, by the browser's clock.
  readonly dayEndsMs: number;
}

function useSprintWords(
  account: UserId | undefined,
  history: readonly FollowedTimer[] | undefined,
  grimoireId?: GrimoireId,
): SprintWords | undefined {
  const saved = useSavedWords();
  const [read, setRead] = useState<SprintRead | undefined>(undefined);
  const [day, setDay] = useState(0);
  let words: SprintWords | undefined;
  let dayEndsMs = 0;
  const doesReadMatch =
    read !== undefined &&
    read.account === account &&
    read.grimoireId === grimoireId &&
    read.history === history;
  if (doesReadMatch) {
    ({ words, dayEndsMs } = read);
  }
  useEffect((): (() => void) | undefined => {
    if (words === undefined) {
      return undefined;
    }
    const timeout = setTimeout(
      () => {
        setDay((previous) => previous + 1);
      },
      Math.max(dayEndsMs - systemNowMs(), 0),
    );
    return (): void => {
      clearTimeout(timeout);
    };
  }, [words, dayEndsMs]);
  useEffect((): (() => void) | undefined => {
    if (
      account === undefined ||
      history === undefined ||
      (doesReadMatch && read.saved === saved && read.day === day)
    ) {
      return undefined;
    }
    let isCurrent = true;
    async function refresh(
      user: UserId,
      timers: readonly FollowedTimer[],
    ): Promise<void> {
      try {
        const answer = await readSprintWordsAction({
          account: user,
          grimoireId,
        });
        if (isCurrent) {
          setRead({
            account: user,
            grimoireId,
            history: timers,
            saved,
            day,
            words: answer,
            dayEndsMs: systemNowMs() + (answer?.msUntilNextDay ?? 0),
          });
        }
      } catch {
        // A failed read leaves the countdown and previous totals visible.
      }
    }
    refresh(account, history).catch(() => undefined);
    return (): void => {
      isCurrent = false;
    };
  }, [account, grimoireId, history, saved, day, doesReadMatch, read]);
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
        startMs === start && isSameSchedule(followed, schedule),
    )?.words ?? 0
  );
}

export { currentSprintWords, useSprintWords };

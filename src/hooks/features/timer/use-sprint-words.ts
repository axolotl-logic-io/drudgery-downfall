import { useEffect, useState } from "react";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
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

// The account's sprint words, read again after each save and each midnight. A
// read that fails is tried again as the device reconnects or the tab comes
// back into view, and until then the previous totals stay.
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
  let readDay = 0;
  const doesReadMatch =
    read !== undefined &&
    read.account === account &&
    read.grimoireId === grimoireId &&
    read.history === history;
  if (doesReadMatch) {
    ({ words, dayEndsMs, day: readDay } = read);
  }
  useEffect((): (() => void) | undefined => {
    if (words === undefined) {
      return undefined;
    }
    function endDay(): void {
      setDay(readDay + 1);
    }
    // A timeout stops while the device sleeps.
    function checkDay(): void {
      if (systemNowMs() >= dayEndsMs) {
        endDay();
      }
    }
    const timeout = setTimeout(endDay, Math.max(dayEndsMs - systemNowMs(), 0));
    document.addEventListener("visibilitychange", checkDay);
    return (): void => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", checkDay);
    };
  }, [words, dayEndsMs, readDay]);
  useEffect((): (() => void) | undefined => {
    if (
      account === undefined ||
      history === undefined ||
      (doesReadMatch && read.saved === saved && readDay === day)
    ) {
      return undefined;
    }
    let isCurrent = true;
    let isReading = false;
    const user = account;
    const timers = history;
    async function refresh(): Promise<void> {
      if (isReading) {
        return;
      }
      isReading = true;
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
      isReading = false;
    }
    function retry(): void {
      if (!document.hidden) {
        reportAsyncEventFailure(refresh());
      }
    }
    reportAsyncEventFailure(refresh());
    globalThis.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return (): void => {
      isCurrent = false;
      globalThis.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [account, grimoireId, history, saved, day, doesReadMatch, read, readDay]);
  if (words !== undefined && readDay !== day) {
    return {
      ...words,
      sprints: words.sprints.map((sprint) => ({
        ...sprint,
        writtenToday: false,
      })),
    };
  }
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

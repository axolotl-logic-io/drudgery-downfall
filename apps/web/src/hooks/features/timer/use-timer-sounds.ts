import { type RefObject, useEffect, useRef } from "react";
import { playSound } from "@/components/features/sounds/sound-effects.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";

// How late the timer may notice a period's start and still play its sound.
// A background tab may read its clock only once a minute.
const LATE_LIMIT_MS = 60_000;

interface Shown {
  readonly schedule: string;
  // The latest period shown, or -Infinity before the schedule starts.
  readonly periodStart: number;
}

// The timers on the page that follow each schedule. The Timer page and the
// Timer panel can show the same one, and only the first of them plays.
const followers = new Map<string, Set<RefObject<Shown | undefined>>>();

// Plays the timer's sound as a period begins: when the timer first shows a
// later period than the one before, at most a minute after it began. The
// first time a schedule shows plays nothing, and neither does coming back to
// a period that began longer ago, so missed periods are never replayed.
function useTimerSounds(
  schedule: TimerSchedule,
  nowMs: number | undefined,
  phase: TimerPhase | undefined,
): void {
  const shownRef = useRef<Shown | undefined>(undefined);
  const path = timerPath(schedule);
  const isFollowing = nowMs !== undefined;
  const kind = phase?.kind;
  let periodStart = Number.NEGATIVE_INFINITY;
  if (phase !== undefined && phase.kind !== "not-started") {
    periodStart = phase.startMs;
  }
  useEffect((): (() => void) | undefined => {
    if (!isFollowing) {
      return undefined;
    }
    const group = followers.get(path) ?? new Set();
    followers.set(path, group.add(shownRef));
    return (): void => {
      group.delete(shownRef);
      if (group.size === 0) {
        followers.delete(path);
      }
    };
  }, [path, isFollowing]);
  useEffect(() => {
    if (nowMs === undefined) {
      return;
    }
    let before: number | undefined;
    if (shownRef.current?.schedule === path) {
      before = shownRef.current.periodStart;
    }
    shownRef.current = {
      schedule: path,
      periodStart: Math.max(periodStart, before ?? periodStart),
    };
    const [player] = followers.get(path) ?? [];
    if (
      before === undefined ||
      periodStart <= before ||
      nowMs - periodStart > LATE_LIMIT_MS ||
      player !== shownRef
    ) {
      return;
    }
    if (kind === "break") {
      playSound("break-begins");
    } else {
      playSound("work-begins");
    }
  }, [path, nowMs, kind, periodStart]);
}

export { useTimerSounds };

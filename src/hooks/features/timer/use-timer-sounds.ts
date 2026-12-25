import { type RefObject, useEffect, useRef, useSyncExternalStore } from "react";
import { playSound } from "@/components/features/sounds/sound-effects.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";

// How late the timer may notice a period's start and still play its sound.
// A background tab may read its clock only once a minute.
const LATE_LIMIT_MS: number = MS_PER_MINUTE;

interface Shown {
  readonly schedule: string;
  // The latest period shown, or -Infinity before the schedule starts.
  readonly periodStart: number;
}

// The timers on the page that follow each schedule. The Timer page and the
// Timer panel can show the same one, and only the first of them plays.
const followers = new Map<string, Set<RefObject<Shown | undefined>>>();

// The timers on the page that silence every other one.
const soloists = new Set<RefObject<Shown | undefined>>();
const soloListeners = new Set<() => void>();

function subscribeSolo(listener: () => void): () => void {
  soloListeners.add(listener);
  return (): void => {
    soloListeners.delete(listener);
  };
}

function tellSoloListeners(): void {
  for (const listener of soloListeners) {
    listener();
  }
}

function hasSoloist(): boolean {
  return soloists.size > 0;
}

function hasSoloistOnServer(): boolean {
  return false;
}

// Whether a solo timer shows on the page.
function useHasSoloTimer(): boolean {
  return useSyncExternalStore(subscribeSolo, hasSoloist, hasSoloistOnServer);
}

// Plays the timer's sound as a period begins: when the timer first shows a
// later period than the one before, at most a minute after it began. The
// first time a schedule shows plays nothing, and neither does coming back to
// a period that began longer ago, so missed periods are never replayed. While
// a solo timer shows, no other timer plays. A silent timer keeps track of its
// periods and plays nothing.
function useTimerSounds(
  schedule: TimerSchedule,
  nowMs: number | undefined,
  phase: TimerPhase | undefined,
  role: "solo" | "silent" | "usual" = "usual",
): void {
  const shownRef = useRef<Shown | undefined>(undefined);
  const path = timerPath(schedule);
  const isFollowing = nowMs !== undefined;
  const kind = phase?.kind;
  const periodStart =
    phase !== undefined && phase.kind !== "not-started"
      ? phase.startMs
      : Number.NEGATIVE_INFINITY;
  useEffect((): (() => void) | undefined => {
    if (!isFollowing) {
      return undefined;
    }
    const group = followers.get(path) ?? new Set();
    followers.set(path, group.add(shownRef));
    if (role === "solo") {
      soloists.add(shownRef);
      tellSoloListeners();
    }
    return (): void => {
      group.delete(shownRef);
      soloists.delete(shownRef);
      tellSoloListeners();
      if (group.size === 0) {
        followers.delete(path);
      }
    };
  }, [path, isFollowing, role]);
  useEffect(() => {
    if (nowMs === undefined) {
      return;
    }
    const before: number | undefined =
      shownRef.current?.schedule === path
        ? shownRef.current.periodStart
        : undefined;
    shownRef.current = {
      schedule: path,
      periodStart: Math.max(periodStart, before ?? periodStart),
    };
    const [player] = hasSoloist() ? soloists : (followers.get(path) ?? []);
    if (
      role === "silent" ||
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
  }, [path, nowMs, kind, periodStart, role]);
}

export { useHasSoloTimer, useTimerSounds };

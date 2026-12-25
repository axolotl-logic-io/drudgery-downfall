import { type RefObject, useEffect, useRef, useSyncExternalStore } from "react";
import { playSound } from "@/components/features/sounds/sound-effects.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";

// A background tab may read its clock only once a minute.
const LATE_LIMIT_MS: number = MS_PER_MINUTE;

interface Shown {
  readonly schedule: string;
  readonly periodStart: number;
}

const followers = new Map<string, Set<RefObject<Shown | undefined>>>();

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

function useHasSoloTimer(): boolean {
  return useSyncExternalStore(subscribeSolo, hasSoloist, hasSoloistOnServer);
}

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
  const periodStart = phase?.startMs;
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
    if (nowMs === undefined || periodStart === undefined) {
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

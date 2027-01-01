import { createContext, use } from "react";
import type { CurrentTimer, SharedSchedule } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";

interface AccountTimer {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
  /** Whether a live fight decides the timer, so that it can't start or stop now. */
  readonly followsFight: boolean;
  readonly history: CurrentTimer["history"];
  readonly start: (durations: TimerDurations) => Promise<void>;
  readonly stop: () => Promise<void>;
  readonly follow: (shared: SharedSchedule, signal: AbortSignal) => Promise<void>;
}

const TimerContext = createContext<AccountTimer | undefined>(undefined);
TimerContext.displayName = "TimerContext";

function useAccountTimer(): AccountTimer | undefined {
  return use(TimerContext);
}

export { TimerContext, useAccountTimer };

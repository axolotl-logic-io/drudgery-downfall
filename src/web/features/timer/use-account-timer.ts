import { createContext, use } from "react";
import type {
  CurrentTimer,
  SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import type {
  TimerDurations,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";

interface AccountTimer {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
  readonly history: CurrentTimer["history"];
  readonly start: (durations: TimerDurations) => Promise<void>;
  readonly stop: () => Promise<void>;
  readonly follow: (
    shared: SharedSchedule,
    signal: AbortSignal,
  ) => Promise<void>;
}

const TimerContext = createContext<AccountTimer | undefined>(undefined);
TimerContext.displayName = "TimerContext";

function useAccountTimer(): AccountTimer | undefined {
  return use(TimerContext);
}

export { TimerContext, useAccountTimer };

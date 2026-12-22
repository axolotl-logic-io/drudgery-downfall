import { createContext, use } from "react";
import type { UserId } from "@/shared/domain/ids.ts";
import type { CurrentTimer } from "@/shared/domain/timer/current-timer.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";

interface AccountTimer {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
  readonly history: CurrentTimer["history"];
  readonly start: (
    schedule: TimerSchedule,
  ) => Promise<TimerSchedule | undefined>;
}

const TimerContext = createContext<AccountTimer | undefined>(undefined);
TimerContext.displayName = "TimerContext";

function useAccountTimer(): AccountTimer | undefined {
  return use(TimerContext);
}

export { TimerContext, useAccountTimer };

import { createContext, use } from "react";
import type { UserId } from "@/ids.ts";
import type { TimerSchedule } from "@/shared/contracts/timer.ts";

interface AccountTimer {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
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

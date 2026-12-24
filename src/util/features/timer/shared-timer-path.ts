import type { Route } from "next";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";

const SHARED_TIMERS = `${TIMER_PATH}/user/` as const;

function sharedTimerAccount(path: string): UserId | undefined {
  if (!path.startsWith(SHARED_TIMERS)) {
    return undefined;
  }
  return USER_ID.safeParse(path.slice(SHARED_TIMERS.length)).data;
}

function sharedTimerPath(account: UserId): Route {
  return `${SHARED_TIMERS}${account}`;
}

export { sharedTimerAccount, sharedTimerPath };

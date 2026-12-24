import type { Route } from "next";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";

function sharedTimerPath(account: UserId): Route {
  return `${TIMER_PATH}/user/${account}`;
}

export { sharedTimerPath };

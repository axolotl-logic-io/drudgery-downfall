import type { Route } from "next";
import type { UserId } from "@/domain/shared/ids.ts";
import { TIMER_MODE_PARAM, TIMER_PATH } from "@/shared/constants/timer.ts";
import { TIMER_ONLY_VALUE } from "@/shared/features/timer/timer-path.ts";

function sharedTimerPath(account: UserId): Route {
  return `${TIMER_PATH}/user/${account}`;
}

function obsTimerPath(account: UserId): Route {
  return `${TIMER_PATH}/user/${account}?${TIMER_MODE_PARAM}=${TIMER_ONLY_VALUE}`;
}

export { obsTimerPath, sharedTimerPath };

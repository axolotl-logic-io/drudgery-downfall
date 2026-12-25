import type { Route } from "next";
import {
  TIMER_MODE_PARAM,
  TIMER_PATH,
} from "@/constants/features/timer/timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { TIMER_ONLY_VALUE } from "@/util/features/timer/timer-path.ts";

function sharedTimerPath(account: UserId): Route {
  return `${TIMER_PATH}/user/${account}`;
}

// The account's timer alone, for an OBS browser source: the Focus Timer,
// without the header or its panels.
function obsTimerPath(account: UserId): Route {
  return `${TIMER_PATH}/user/${account}?${TIMER_MODE_PARAM}=${TIMER_ONLY_VALUE}`;
}

export { obsTimerPath, sharedTimerPath };

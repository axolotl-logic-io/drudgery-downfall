import type { Route } from "next";
import { parseUserId, type UserId } from "@/shared/domain/ids.ts";
import {
  GLOBAL_START_MS,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import { timerPath } from "@/shared/presentation/timer/timer-path.ts";

const SHARED_TIMER_PATH = /^\/timer\/user\/(?<account>[^/]+)$/u;

function sharedTimerAccount(path: string): UserId | undefined {
  const { account } = SHARED_TIMER_PATH.exec(path)?.groups ?? {};
  if (account !== undefined) {
    return parseUserId(account);
  }
  return undefined;
}

function sharedTimerPath(account: UserId): Route {
  return `/timer/user/${account}`;
}

function currentTimerPath(account: UserId, schedule: TimerSchedule): Route {
  if (schedule.startMs === GLOBAL_START_MS) {
    return timerPath(schedule);
  }
  return sharedTimerPath(account);
}

export { currentTimerPath, sharedTimerAccount, sharedTimerPath };

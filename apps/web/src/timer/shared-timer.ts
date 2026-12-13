import type { Route } from "next";
import type { UserId } from "@/ids.ts";

const SHARED_TIMER_PATH = /^\/timer\/user\/[^/]+$/u;

function isSharedTimerPath(path: string): boolean {
  return SHARED_TIMER_PATH.test(path);
}

function sharedTimerPath(account: UserId): Route {
  return `/timer/user/${account}`;
}

export { isSharedTimerPath, sharedTimerPath };

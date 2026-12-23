import type { Route } from "next";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";

const SHARED_TIMER_PATH = /^\/timer\/user\/(?<account>[^/]+)$/u;

function sharedTimerAccount(path: string): UserId | undefined {
  const { account } = SHARED_TIMER_PATH.exec(path)?.groups ?? {};
  return USER_ID.safeParse(account).data;
}

function sharedTimerPath(account: UserId): Route {
  return `/timer/user/${account}`;
}

export { sharedTimerAccount, sharedTimerPath };

import type { Route } from "next";
import type { UserId } from "@/domain/shared/ids.ts";
import { parseUserId } from "@/shared/text/ids.ts";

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

export { sharedTimerAccount, sharedTimerPath };

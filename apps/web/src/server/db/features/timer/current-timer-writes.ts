import type { UserId } from "@/domain/ids.ts";
import type { CurrentTimer } from "@/domain/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/timer/schedule.ts";
import { readTimer } from "@/server/db/features/timer/current-timer-reads.ts";
import { expireOwnRead } from "@/server/db/shared/read-cache.ts";
import { accountWrite } from "@/server/db/shared/write-transaction.ts";
import { accountTimers } from "@/server/db/tables/account-timers.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { GLOBAL_START_MS } from "@/shared/constants/timer.ts";
import { changeFollowedTimer } from "@/shared/rules/timer/sprints.ts";

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  isGlobal: boolean,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer | undefined> {
  const saved = await accountWrite(
    "startCurrentTimer",
    account,
    async (tx): Promise<CurrentTimer> => {
      const previous = await readTimer(tx, account);
      const now = clock();
      let startMs = now;
      if (isGlobal) {
        startMs = GLOBAL_START_MS;
      }
      const history = changeFollowedTimer(
        previous.history,
        { ...durations, startMs },
        now,
      );
      if (history === previous.history) {
        return previous;
      }
      const next = { revision: previous.revision + 1, history };
      await tx
        .insert(accountTimers)
        .values({ userId: account, ...next })
        .onConflictDoUpdate({ target: accountTimers.userId, set: next });
      return next;
    },
    "update",
  );
  if (saved === "missing") {
    return undefined;
  }
  expireOwnRead(account, "timer");
  return saved;
}

export { startCurrentTimer };

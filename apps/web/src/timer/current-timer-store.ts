import { eq } from "drizzle-orm";
import { systemNowMs } from "@/clock.ts";
import { inTransaction } from "@/db/client.ts";
import { expireReads } from "@/db/read-cache.ts";
import { accountTimers } from "@/db/tables/account-timers.ts";
import { users } from "@/db/tables/users.ts";
import type { UserId } from "@/ids.ts";
import type { CurrentTimer } from "@/shared/contracts/timer.ts";
import { readTimer } from "./current-timer-reads.ts";
import { GLOBAL_START_MS, type TimerDurations } from "./schedule.ts";
import { changeFollowedTimer } from "./sprints.ts";

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  global: boolean,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer | undefined> {
  const saved = await inTransaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, account))
      .for("update");
    if (user === undefined) {
      return;
    }
    const previous = await readTimer(tx, account);
    const now = clock();
    let startMs = now;
    if (global) {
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
  });
  if (saved !== undefined) {
    expireReads({ accounts: [account] });
  }
  return saved;
}

export { startCurrentTimer };

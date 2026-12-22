import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import type { CurrentTimer } from "@/domain/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/timer/schedule.ts";
import { inTransaction } from "@/server/infrastructure/db/client.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { accountTimers } from "@/server/infrastructure/db/tables/account-timers.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { readTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { GLOBAL_START_MS } from "@/shared/constants/timer.ts";
import { changeFollowedTimer } from "@/shared/rules/timer/sprints.ts";

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  isGlobal: boolean,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer | undefined> {
  const saved = await inTransaction(
    async (tx): Promise<CurrentTimer | undefined> => {
      const [user] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, account))
        .for("update");
      if (user === undefined) {
        return undefined;
      }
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
  );
  if (saved !== undefined) {
    expireReads({ accounts: [account] });
  }
  return saved;
}

export { startCurrentTimer };

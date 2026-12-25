import { eq, sql } from "drizzle-orm";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { timerOf } from "@/server/features/timer/current-timer-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  changeFollowedTimer,
  stopFollowedTimer,
} from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

// Each round of simultaneous changes saves at least one of them, so this
// many can happen at once before a start fails.
const START_ATTEMPTS = 8;

// The account's saved timer, with the revision its row holds, or null without
// a row.
async function readSavedTimer(account: UserId): Promise<{
  readonly timer: CurrentTimer;
  readonly savedRevision: number | null;
}> {
  const [row] = await getDb()
    .select({
      revision: accountTimers.revision,
      history: accountTimers.history,
    })
    .from(accountTimers)
    .where(eq(accountTimers.userId, account));
  return { timer: timerOf(row), savedRevision: row?.revision ?? null };
}

// Saves the timer unless its row changed since it held savedRevision.
async function wasTimerSaved(
  account: UserId,
  timer: CurrentTimer,
  savedRevision: number | null,
): Promise<boolean> {
  const saved = await getDb()
    .insert(accountTimers)
    .values({ userId: account, ...timer })
    .onConflictDoUpdate({
      target: accountTimers.userId,
      set: timer,
      // Without a row to start from, a row found now is another start's.
      setWhere: sql`${accountTimers.revision} = ${savedRevision}::integer`,
    })
    .returning({ revision: accountTimers.revision });
  return saved.length > 0;
}

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer> {
  async function start(attempts: number): Promise<CurrentTimer> {
    const { timer: previous, savedRevision } = await readSavedTimer(account);
    const now = clock();
    const history = changeFollowedTimer(
      previous.history,
      { ...durations, startMs: now },
      now,
    );
    if (history === previous.history) {
      return previous;
    }
    const next = { revision: previous.revision + 1, history };
    if (await wasTimerSaved(account, next, savedRevision)) {
      return next;
    }
    if (attempts <= 1) {
      throw new Error("Other changes kept overtaking the start");
    }
    return await start(attempts - 1);
  }
  const saved = await withAppErrors("startCurrentTimer", () =>
    start(START_ATTEMPTS),
  );
  expireOwnRead(account, "timer");
  return saved;
}

// Stops the timer that revision shows. A timer that has changed since, as
// another device can start or stop one, stays as it is. Answers with the
// account's timer either way.
async function stopCurrentTimer(
  account: UserId,
  revision: number,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer> {
  const saved = await withAppErrors("stopCurrentTimer", async () => {
    const { timer, savedRevision } = await readSavedTimer(account);
    if (timer.revision !== revision) {
      return timer;
    }
    const next = {
      revision: revision + 1,
      history: stopFollowedTimer(timer.history, clock()),
    };
    if (await wasTimerSaved(account, next, savedRevision)) {
      return next;
    }
    return (await readSavedTimer(account)).timer;
  });
  expireOwnRead(account, "timer");
  return saved;
}

export { startCurrentTimer, stopCurrentTimer };

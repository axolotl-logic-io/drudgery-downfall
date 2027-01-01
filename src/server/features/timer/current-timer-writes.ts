import { eq, sql } from "drizzle-orm";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { timerOf } from "@/server/features/timer/current-timer-reads.ts";
import { type Database, getDb, type Transaction } from "@/server/shared/db/client.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { changeFollowedTimer, stopFollowedTimer } from "@/shared/features/timer/sprints.ts";

const START_ATTEMPTS = 8;

async function readSavedTimer(
  db: Pick<Database, "select">,
  account: UserId,
): Promise<{
  readonly timer: CurrentTimer;
  readonly savedRevision: number | null;
}> {
  const [row] = await db
    .select({
      revision: accountTimers.revision,
      history: accountTimers.history,
    })
    .from(accountTimers)
    .where(eq(accountTimers.userId, account));
  return { timer: timerOf(account, row), savedRevision: row?.revision ?? null };
}

async function wasTimerSaved(
  db: Pick<Database, "insert">,
  account: UserId,
  timer: CurrentTimer,
  savedRevision: number | null,
): Promise<boolean> {
  const saved = await db
    .insert(accountTimers)
    .values({ userId: account, ...timer })
    .onConflictDoUpdate({
      target: accountTimers.userId,
      set: timer,
      setWhere: sql`${accountTimers.revision} = ${savedRevision}::integer`,
    })
    .returning({ revision: accountTimers.revision });
  return saved.length > 0;
}

interface ScheduleChange {
  readonly schedule: TimerSchedule;
  readonly at: number;
}

async function saveSchedule(
  db: Pick<Database, "select" | "insert">,
  account: UserId,
  change: () => ScheduleChange,
  attempts: number = START_ATTEMPTS,
): Promise<CurrentTimer> {
  const { timer: previous, savedRevision } = await readSavedTimer(db, account);
  const { schedule, at } = change();
  const history = changeFollowedTimer(previous.history, schedule, at);
  if (history === previous.history) {
    return previous;
  }
  const next = { revision: previous.revision + 1, history };
  if (await wasTimerSaved(db, account, next, savedRevision)) {
    return next;
  }
  if (attempts <= 1) {
    throw new Error("Other changes kept overtaking the start");
  }
  return await saveSchedule(db, account, change, attempts - 1);
}

/**
 * Switches the account to a timer that may have started earlier. The caller's
 * transaction must expire the account's cached reads.
 */
async function followSchedule(
  tx: Transaction,
  account: UserId,
  schedule: TimerSchedule,
  at: Date,
): Promise<void> {
  await saveSchedule(tx, account, () => ({ schedule, at: at.getTime() }));
}

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer> {
  const saved = await withAppErrors(
    "startCurrentTimer",
    () =>
      saveSchedule(getDb(), account, () => {
        const at = clock();
        return { schedule: { ...durations, startMs: at }, at };
      }),
    account,
  );
  expireOwnRead(account, "timer");
  return saved;
}

async function stopCurrentTimer(
  account: UserId,
  revision: number,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer> {
  const saved = await withAppErrors(
    "stopCurrentTimer",
    async () => {
      const db = getDb();
      const { timer, savedRevision } = await readSavedTimer(db, account);
      if (timer.revision !== revision) {
        return timer;
      }
      const next = {
        revision: revision + 1,
        history: stopFollowedTimer(timer.history, clock()),
      };
      if (await wasTimerSaved(db, account, next, savedRevision)) {
        return next;
      }
      return (await readSavedTimer(db, account)).timer;
    },
    account,
  );
  expireOwnRead(account, "timer");
  return saved;
}

export { followSchedule, startCurrentTimer, stopCurrentTimer };

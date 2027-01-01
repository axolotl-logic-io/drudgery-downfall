import { eq, sql } from "drizzle-orm";
import type { CurrentTimer, SavedTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { timerOf } from "@/server/features/timer/current-timer-reads.ts";
import { mayBeInLiveFight } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { changeFollowedTimer, stopFollowedTimer } from "@/shared/features/timer/sprints.ts";

const CHANGE_ATTEMPTS = 8;

type TimerChangeResult = SavedTimer | { readonly kind: "in-fight" };

interface TimerRead {
  readonly timer: CurrentTimer;
  readonly savedRevision: number | null;
  readonly mayBeInLiveFight: boolean;
}

// A change that commits while this waits for the lock isn't in the answer.
// `wasTimerSaved` finds out.
async function readLockedTimer(tx: Transaction, account: UserId): Promise<TimerRead> {
  const [row] = await tx
    .select({
      saved: { revision: accountTimers.revision, history: accountTimers.history },
      mayBeInLiveFight: mayBeInLiveFight(account),
    })
    .from(users)
    .leftJoin(accountTimers, eq(accountTimers.userId, users.id))
    .where(eq(users.id, account))
    .for("no key update", { of: users });
  const saved = row?.saved ?? undefined;
  return {
    timer: timerOf(account, saved),
    savedRevision: saved?.revision ?? null,
    mayBeInLiveFight: row?.mayBeInLiveFight === true,
  };
}

/** Saves nothing if the timer or the fight has changed since the read. */
async function wasTimerSaved(
  tx: Transaction,
  account: UserId,
  timer: CurrentTimer,
  read: TimerRead,
): Promise<boolean> {
  const saved = await tx
    .insert(accountTimers)
    .values({ userId: account, ...timer })
    .onConflictDoUpdate({
      target: accountTimers.userId,
      set: timer,
      setWhere: sql`${accountTimers.revision} = ${read.savedRevision}::integer
        and (${read.mayBeInLiveFight}::boolean or not ${mayBeInLiveFight(account)})`,
    })
    .returning({ revision: accountTimers.revision });
  return saved.length > 0;
}

/** Only a replay tells whether a live fight is over, because it can end without a saved end. */
async function isInLiveFight(tx: Transaction, account: UserId): Promise<boolean> {
  const { activity } = await replayFrom(tx, account, { clock: sql`statement_timestamp()` });
  return activity.skirmish?.isFighting === true && activity.skirmish.schedule !== undefined;
}

interface TimerChange {
  /** Answers with the same timer when there is nothing to change. */
  readonly next: (timer: CurrentTimer) => CurrentTimer;
  readonly isForFight?: boolean;
}

/** Changes the timer, unless a live fight decides it and this isn't the fight's own change. */
async function changeTimer(
  tx: Transaction,
  account: UserId,
  change: TimerChange,
  attempts: number = CHANGE_ATTEMPTS,
): Promise<TimerChangeResult> {
  const read = await readLockedTimer(tx, account);
  if (change.isForFight !== true && read.mayBeInLiveFight && (await isInLiveFight(tx, account))) {
    return { kind: "in-fight" };
  }
  const timer = change.next(read.timer);
  if (timer === read.timer || (await wasTimerSaved(tx, account, timer, read))) {
    return { kind: "saved", timer };
  }
  if (attempts <= 1) {
    throw new Error("Other changes kept overtaking this one");
  }
  return await changeTimer(tx, account, change, attempts - 1);
}

function withSchedule(timer: CurrentTimer, schedule: TimerSchedule, at: number): CurrentTimer {
  const history = changeFollowedTimer(timer.history, schedule, at);
  return history === timer.history ? timer : { revision: timer.revision + 1, history };
}

/**
 * Switches the account to a live fight's timer, which may have started earlier.
 * The caller's transaction must expire the account's cached reads.
 */
async function followSchedule(
  tx: Transaction,
  account: UserId,
  schedule: TimerSchedule,
  at: Date,
): Promise<void> {
  await changeTimer(tx, account, {
    next: (timer) => withSchedule(timer, schedule, at.getTime()),
    isForFight: true,
  });
}

function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  clock: () => number = systemNowMs,
): Promise<TimerChangeResult> {
  return saveChange({ name: "startCurrentTimer", user: account, changed: "timer" }, (tx) =>
    changeTimer(tx, account, {
      next: (timer) => {
        const at = clock();
        return withSchedule(timer, { ...durations, startMs: at }, at);
      },
    }),
  );
}

/** Stops the timer that the page shows. It leaves one that started since. */
function stopCurrentTimer(
  account: UserId,
  revision: number,
  clock: () => number = systemNowMs,
): Promise<TimerChangeResult> {
  return saveChange({ name: "stopCurrentTimer", user: account, changed: "timer" }, (tx) =>
    changeTimer(tx, account, {
      next: (timer) =>
        timer.revision === revision
          ? { revision: revision + 1, history: stopFollowedTimer(timer.history, clock()) }
          : timer,
    }),
  );
}

export { followSchedule, startCurrentTimer, stopCurrentTimer };

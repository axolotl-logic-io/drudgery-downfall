import { eq, sql } from "drizzle-orm";
import { GLOBAL_START_MS } from "@/constants/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { timerOf } from "@/server/features/timer/current-timer-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { changeFollowedTimer } from "@/util/features/timer/sprints.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

// Each round of simultaneous starts saves at least one of them, so this
// many can happen at once before one fails.
const START_ATTEMPTS = 8;

// The account's saved timer, with the revision its row holds, or undefined
// when the account is gone.
async function readSavedTimer(
  account: UserId,
): Promise<
  | { readonly timer: CurrentTimer; readonly savedRevision: number | null }
  | undefined
> {
  const [row] = await getDb()
    .select({
      revision: accountTimers.revision,
      history: accountTimers.history,
    })
    .from(users)
    .leftJoin(accountTimers, eq(accountTimers.userId, users.id))
    .where(eq(users.id, account));
  return row && { timer: timerOf(row), savedRevision: row.revision };
}

// Saves the timer unless its row changed since it held savedRevision. It
// holds the account, so an account deleted meanwhile saves nothing.
async function wasTimerSaved(
  account: UserId,
  { revision, history }: CurrentTimer,
  savedRevision: number | null,
): Promise<boolean> {
  const db = getDb();
  const next = {
    revision: sql<number>`${revision}::integer`,
    history: sql<unknown>`${JSON.stringify(history)}::jsonb`,
  };
  const saved = await db
    .insert(accountTimers)
    .select(
      db
        .select({
          userId: users.id,
          revision: next.revision.as("revision"),
          history: next.history.as("history"),
        })
        .from(users)
        .where(eq(users.id, account))
        .for("key share"),
    )
    .onConflictDoUpdate({
      target: accountTimers.userId,
      set: next,
      // Without a row to start from, a row found now is another start's.
      setWhere: sql`${accountTimers.revision} = ${savedRevision}::integer`,
    })
    .returning({ revision: accountTimers.revision });
  return saved.length > 0;
}

async function startCurrentTimer(
  account: UserId,
  durations: TimerDurations,
  isGlobal: boolean,
  clock: () => number = systemNowMs,
): Promise<CurrentTimer | undefined> {
  async function start(attempts: number): Promise<CurrentTimer | undefined> {
    const read = await readSavedTimer(account);
    if (read === undefined) {
      return undefined;
    }
    const { timer: previous, savedRevision } = read;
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
    if (await wasTimerSaved(account, next, savedRevision)) {
      return next;
    }
    if (attempts <= 1) {
      throw new Error("Other starts kept changing the timer");
    }
    return await start(attempts - 1);
  }
  const saved = await withAppErrors("startCurrentTimer", () =>
    start(START_ATTEMPTS),
  );
  if (saved !== undefined) {
    expireOwnRead(account, "timer");
  }
  return saved;
}

export { startCurrentTimer };

import { eq } from "drizzle-orm";
import {
  CURRENT_TIMER,
  type CurrentTimer,
  type SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepOwnRead, tagUserRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { EMPTY_TIMER } from "@/shared/constants/timer.ts";
import { activeTimer } from "@/shared/features/timer/sprints.ts";

function timerOf(
  account: UserId,
  row: { readonly revision: number; readonly history: unknown } | undefined,
): CurrentTimer {
  if (row === undefined) {
    return EMPTY_TIMER;
  }
  const { data, error } = CURRENT_TIMER.safeParse(row);
  if (data === undefined) {
    logFailure("app-error", "unreadable", { operation: "timerOf", account }, error);
    return { ...EMPTY_TIMER, revision: row.revision };
  }
  return data;
}

async function readCurrentTimer(user: UserId): Promise<CurrentTimer> {
  "use cache";
  keepOwnRead(user, "timer");
  return await withAppErrors(
    "readCurrentTimer",
    async () => {
      const [row] = await getDb()
        .select({
          revision: accountTimers.revision,
          history: accountTimers.history,
        })
        .from(accountTimers)
        .where(eq(accountTimers.userId, user));
      return timerOf(user, row);
    },
    user,
  );
}

interface TimerOwner {
  readonly name: string | undefined;
  readonly timer: CurrentTimer;
}

// The shared timer's header and page both ask for this, and share one statement.
async function readTimerOwner(account: UserId): Promise<TimerOwner> {
  "use cache";
  keepOwnRead(account, "timer");
  tagUserRead(account);
  return await withAppErrors(
    "readTimerOwner",
    async () => {
      const [owner] = await getDb()
        .select({
          name: users.name,
          timer: {
            revision: accountTimers.revision,
            history: accountTimers.history,
          },
        })
        .from(users)
        .leftJoin(accountTimers, eq(accountTimers.userId, users.id))
        .where(eq(users.id, account));
      return {
        name: owner?.name ?? undefined,
        timer: timerOf(account, owner?.timer ?? undefined),
      };
    },
    account,
  );
}

async function readSharedTimer(account: UserId): Promise<SharedSchedule> {
  const { timer } = await readTimerOwner(account);
  return { revision: timer.revision, schedule: activeTimer(timer.history) ?? null };
}

/** Anyone can ask, so the answer never has the email address. */
async function readTimerOwnerName(account: UserId): Promise<string | undefined> {
  const { name } = await readTimerOwner(account);
  return name;
}

export { readCurrentTimer, readSharedTimer, readTimerOwnerName, timerOf };

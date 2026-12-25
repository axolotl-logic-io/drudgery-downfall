import { eq } from "drizzle-orm";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
} from "@/domain/features/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepOwnRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { activeTimer } from "@/util/features/timer/sprints.ts";

// The timer in an account_timers row, empty without a row. A row that can't be
// read keeps its revision, so that a page that shows the timer takes the next
// change to it.
function timerOf(
  row: { readonly revision: number; readonly history: unknown } | undefined,
): CurrentTimer {
  if (row === undefined) {
    return EMPTY_TIMER;
  }
  const { data, error } = CURRENT_TIMER.safeParse(row);
  if (data === undefined) {
    logFailure("app-error", "unreadable", "timerOf", error);
    return { ...EMPTY_TIMER, revision: row.revision };
  }
  return data;
}

async function readCurrentTimer(user: UserId): Promise<CurrentTimer> {
  "use cache";
  keepOwnRead(user, "timer");
  return await withAppErrors("readCurrentTimer", async () => {
    const [row] = await getDb()
      .select({
        revision: accountTimers.revision,
        history: accountTimers.history,
      })
      .from(accountTimers)
      .where(eq(accountTimers.userId, user));
    return timerOf(row);
  });
}

// The account publishes one schedule. Sprint history stays in its private read.
async function readSharedTimer(account: UserId): Promise<TimerSchedule | null> {
  const { history } = await readCurrentTimer(account);
  return activeTimer(history) ?? null;
}

export { readCurrentTimer, readSharedTimer, timerOf };

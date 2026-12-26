import { eq } from "drizzle-orm";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
  type SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepOwnRead } from "@/server/shared/db/read-cache.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { activeTimer } from "@/util/features/timer/sprints.ts";

function timerOf(
  account: UserId,
  row: { readonly revision: number; readonly history: unknown } | undefined,
): CurrentTimer {
  if (row === undefined) {
    return EMPTY_TIMER;
  }
  const { data, error } = CURRENT_TIMER.safeParse(row);
  if (data === undefined) {
    logFailure(
      "app-error",
      "unreadable",
      { operation: "timerOf", account },
      error,
    );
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

async function readSharedTimer(account: UserId): Promise<SharedSchedule> {
  const { revision, history } = await readCurrentTimer(account);
  return { revision, schedule: activeTimer(history) ?? null };
}

export { readCurrentTimer, readSharedTimer, timerOf };

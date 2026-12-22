import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import {
  CURRENT_TIMER,
  type CurrentTimer,
} from "@/domain/timer/current-timer.ts";
import type { TimerSchedule } from "@/domain/timer/schedule.ts";
import { type Database, getDb } from "@/server/db/shared/client.ts";
import { keepOwnRead } from "@/server/db/shared/read-cache.ts";
import { accountTimers } from "@/server/db/tables/account-timers.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { EMPTY_TIMER } from "@/shared/constants/timer.ts";
import { activeTimer } from "@/shared/rules/timer/sprints.ts";

async function readTimer(
  db: Pick<Database, "select">,
  account: UserId,
): Promise<CurrentTimer> {
  return await withAppErrors("read timer", async () => {
    const [row] = await db
      .select({
        revision: accountTimers.revision,
        history: accountTimers.history,
      })
      .from(accountTimers)
      .where(eq(accountTimers.userId, account));
    return CURRENT_TIMER.safeParse(row).data ?? EMPTY_TIMER;
  });
}

async function readCurrentTimer(user: UserId): Promise<CurrentTimer> {
  "use cache";
  keepOwnRead(user, "timer");
  return await readTimer(getDb(), user);
}

// The account publishes one schedule. Sprint history stays in its private read.
async function readSharedTimer(account: UserId): Promise<TimerSchedule | null> {
  const { history } = await readCurrentTimer(account);
  return activeTimer(history) ?? null;
}

export { readCurrentTimer, readSharedTimer, readTimer };

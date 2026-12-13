import { eq } from "drizzle-orm";
import { type Database, getDb } from "@/db/client.ts";
import { keepRead } from "@/db/read-cache.ts";
import { accountTimers } from "@/db/tables/account-timers.ts";
import type { UserId } from "@/ids.ts";
import type { CurrentTimer, TimerSchedule } from "@/shared/contracts/timer.ts";
import { CURRENT_TIMER, EMPTY_TIMER } from "./current-timer.ts";
import { activeTimer } from "./sprints.ts";

async function readTimer(
  db: Pick<Database, "select">,
  account: UserId,
): Promise<CurrentTimer> {
  const [row] = await db
    .select({
      revision: accountTimers.revision,
      history: accountTimers.history,
    })
    .from(accountTimers)
    .where(eq(accountTimers.userId, account));
  return CURRENT_TIMER.safeParse(row).data ?? EMPTY_TIMER;
}

async function readCurrentTimer(user: UserId): Promise<CurrentTimer> {
  "use cache";
  keepRead(user, []);
  return await readTimer(getDb(), user);
}

// The account publishes one schedule. Sprint history stays in its private read.
async function readSharedTimer(account: UserId): Promise<TimerSchedule | null> {
  const { history } = await readCurrentTimer(account);
  return activeTimer(history) ?? null;
}

export { readCurrentTimer, readSharedTimer, readTimer };

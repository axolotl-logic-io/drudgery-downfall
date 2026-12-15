import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { type Database, getDb } from "@/db/client.ts";
import { keepRead } from "@/db/read-cache.ts";
import { accountTimers } from "@/db/tables/account-timers.ts";
import type { UserId } from "@/ids.ts";
import type { CurrentTimer, TimerSchedule } from "@/shared/contracts/timer.ts";
import { EMPTY_TIMER } from "./current-timer.ts";
import { SCHEDULE } from "./schedule.ts";

const SAVED_TIMER = z.object({
  revision: z.number().int().nonnegative(),
  latest: z
    .object({ schedule: SCHEDULE, untilMs: z.number().optional() })
    .nullable(),
});

// The last entry in the stored history holds the account's current schedule.
async function readTimer(
  db: Pick<Database, "select">,
  account: UserId,
): Promise<CurrentTimer> {
  const [row] = await db
    .select({
      revision: accountTimers.revision,
      latest: sql`${accountTimers.history} -> -1`,
    })
    .from(accountTimers)
    .where(eq(accountTimers.userId, account));
  const saved = SAVED_TIMER.safeParse(row).data;
  if (saved === undefined) {
    return EMPTY_TIMER;
  }
  const { revision, latest } = saved;
  if (latest === null || latest.untilMs !== undefined) {
    return { revision };
  }
  return { revision, schedule: latest.schedule };
}

async function readCurrentTimer(user: UserId): Promise<CurrentTimer> {
  "use cache";
  keepRead(user, []);
  return await readTimer(getDb(), user);
}

async function readSharedTimer(account: UserId): Promise<TimerSchedule | null> {
  const { schedule } = await readCurrentTimer(account);
  return schedule ?? null;
}

export { readCurrentTimer, readSharedTimer, readTimer };

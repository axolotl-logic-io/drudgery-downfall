// What Home shows beyond the read that every page's header makes: the user's
// pinned widgets, the streaks of their recurring tasks, the ones they snoozed
// and where a new one can go. One statement reads it all.
import { eq, min, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { InboxTaskAddress } from "@/domain/features/inbox/inbox-task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { homePins } from "@/server/features/home/home-pins.ts";
import { snoozesColumn } from "@/server/features/inbox/snooze-reads.ts";
import {
  lastAddedColumn,
  TASK_PASSAGES_COLUMN,
  toStreakTaskPassages,
} from "@/server/features/streaks/streak-add-reads.ts";
import {
  checkOffsColumn,
  RECURRING_COLUMN,
  toStreakGrimoires,
} from "@/server/features/streaks/streak-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/grimoire-read-cache.ts";
import {
  CLOCK,
  clock,
  OPEN_GRIMOIRES,
  openGrimoires,
} from "@/server/shared/db/open-grimoires.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface Home {
  // The user's pinned Home widgets, in order.
  readonly pins: readonly HomePin[];
  readonly streaks: readonly StreakGrimoire[];
  // The tasks the user snoozed today.
  readonly snoozes: readonly InboxTaskAddress[];
  readonly taskPassages: StreakTaskPassages;
}

const OPEN_IDS = new QueryBuilder()
  .select({ id: OPEN_GRIMOIRES.columns.id })
  .from(OPEN_GRIMOIRES.table);

// The seconds to the first midnight of the grimoires open to the user, or null
// when none is.
const SOONEST_MIDNIGHT = new QueryBuilder()
  .select({
    seconds: min(
      secondsToMidnight(CLOCK.only.now, OPEN_GRIMOIRES.columns.timeZone),
    ),
  })
  .from(OPEN_GRIMOIRES.table);

// Home for the user at an instant, now unless given. Kept until the first
// midnight of an owner whose grimoire is open to them, and until a write to
// any of those grimoires, the account, the pins or the snoozes.
async function readHome(user: UserId, at?: Date): Promise<Home> {
  "use cache";
  return await withAppErrors("readHome", async () => {
    const [row] = await getDb()
      .with(clock(databaseInstant(at)), openGrimoires(user))
      .select({
        secondsLeft: sql<number | null>`${SOONEST_MIDNIGHT}`,
        grimoireIds: sql<readonly GrimoireId[]>`array(${OPEN_IDS})`,
        pins: sql`${new QueryBuilder()
          .select({ pins: users.homePins })
          .from(users)
          .where(eq(users.id, user))}`,
        recurring: RECURRING_COLUMN,
        checkOffs: checkOffsColumn(user),
        snoozes: snoozesColumn(user),
        taskPassages: TASK_PASSAGES_COLUMN,
        lastAdded: lastAddedColumn(user),
      })
      .from(CLOCK.table);
    if (row === undefined) {
      throw new Error("Home's read came back empty");
    }
    keepRead(user, row.grimoireIds, {
      secondsLeft: row.secondsLeft ?? undefined,
      ownReads: ["home-pins", "snoozes"],
    });
    return {
      pins: homePins(row.pins),
      streaks: toStreakGrimoires(row),
      snoozes: row.snoozes,
      taskPassages: toStreakTaskPassages(row.taskPassages, row.lastAdded),
    };
  });
}

export { readHome };

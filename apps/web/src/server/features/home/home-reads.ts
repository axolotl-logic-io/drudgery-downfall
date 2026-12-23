// What Home shows beyond the read that every page's header makes: the user's
// pinned widgets, the streaks of their recurring tasks and where a new one can
// go, and the tasks of the passages scheduled today. One statement reads it
// all.
import { eq, min, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { homePins } from "@/server/features/home/home-pins.ts";
import {
  type TodayTask,
  todayTasksColumn,
} from "@/server/features/home/today-tasks.ts";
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
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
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
  // The date in the user's time zone.
  readonly today: LocalDate;
  // The user's pinned Home widgets, in order.
  readonly pins: readonly HomePin[];
  readonly streaks: readonly StreakGrimoire[];
  readonly taskPassages: StreakTaskPassages;
  readonly todayTasks: readonly TodayTask[];
}

const OPEN_IDS = new QueryBuilder()
  .select({ id: OPEN_GRIMOIRES.columns.id })
  .from(OPEN_GRIMOIRES.table);

// The seconds to the first midnight of the grimoires open to the user.
const SOONEST_MIDNIGHT = new QueryBuilder()
  .select({
    seconds: min(
      secondsToMidnight(CLOCK.only.now, OPEN_GRIMOIRES.columns.timeZone),
    ),
  })
  .from(OPEN_GRIMOIRES.table);

// Home for the user, whose own day is timeZone's, at an instant, now unless
// given. Kept until the first midnight of the user or of an owner whose
// grimoire is open to them, and until a write to any of those grimoires, the
// account or the pins.
async function readHome(
  user: UserId,
  timeZone: string,
  at?: Date,
): Promise<Home> {
  "use cache";
  return await withAppErrors("readHome", async () => {
    const zone = sql`${timeZone}::text`;
    const today = dateInTimeZone(CLOCK.only.now, zone);
    const [row] = await getDb()
      .with(clock(databaseInstant(at)), openGrimoires(user))
      .select({
        today: sql<LocalDate>`${today}::text`,
        secondsLeft: sql<number>`least(${secondsToMidnight(CLOCK.only.now, zone)}, ${SOONEST_MIDNIGHT})`,
        grimoireIds: sql<readonly GrimoireId[]>`array(${OPEN_IDS})`,
        pins: sql`${new QueryBuilder()
          .select({ pins: users.homePins })
          .from(users)
          .where(eq(users.id, user))}`,
        recurring: RECURRING_COLUMN,
        checkOffs: checkOffsColumn(user),
        taskPassages: TASK_PASSAGES_COLUMN,
        lastAdded: lastAddedColumn(user),
        todayTasks: todayTasksColumn(today),
      })
      .from(CLOCK.table);
    if (row === undefined) {
      throw new Error("Home's read came back empty");
    }
    keepRead(user, row.grimoireIds, {
      secondsLeft: row.secondsLeft,
      ownReads: ["home-pins"],
    });
    return {
      today: row.today,
      pins: homePins(row.pins),
      streaks: toStreakGrimoires(row),
      taskPassages: toStreakTaskPassages(row.taskPassages, row.lastAdded),
      todayTasks: row.todayTasks,
    };
  });
}

export { readHome };

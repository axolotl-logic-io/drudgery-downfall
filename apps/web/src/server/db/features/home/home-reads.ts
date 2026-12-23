// What Home shows beyond the read that every page's header makes: the user's
// pinned widgets, the streaks of their recurring tasks and where a new one can
// go, and the tasks of the passages scheduled today. One statement reads it
// all.
import { sql } from "drizzle-orm";
import { z } from "zod";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { LocalDate } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { homeParts } from "@/server/db/features/home/home-parts.ts";
import {
  TODAY_TASKS,
  TODAY_TASKS_COLUMN,
  type TodayTask,
} from "@/server/db/features/home/today-tasks.ts";
import {
  lastAddedColumn,
  TASK_PASSAGES_COLUMN,
  toStreakTaskPassages,
} from "@/server/db/features/streaks/streak-add-reads.ts";
import {
  checkOffsColumn,
  RECURRING_COLUMN,
  toStreakGrimoires,
} from "@/server/db/features/streaks/streak-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { homePins } from "@/shared/rules/home/home-pins.ts";

interface Home {
  // The date in the user's time zone.
  readonly today: LocalDate;
  // The user's pinned Home widgets, in order.
  readonly pins: readonly HomePin[];
  readonly streaks: readonly StreakGrimoire[];
  readonly taskPassages: StreakTaskPassages;
  readonly todayTasks: readonly TodayTask[];
}

const HOME_ROW = z.object({
  today: z.string(),
  secondsLeft: z.number(),
  questIds: z.array(GRIMOIRE_ID),
  pins: z.unknown(),
  recurring: z.unknown(),
  checkOffs: z.unknown(),
  taskPassages: z.unknown(),
  lastAdded: z.unknown(),
  todayTasks: TODAY_TASKS,
});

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
    const { rows } = await getDb().execute(sql`
      with ${homeParts(user, timeZone, databaseInstant(at))}
      select me.today::text as today,
             least(me.seconds_left, (select min(seconds_left) from open_quest)) as "secondsLeft",
             array(select id::text from open_quest) as "questIds",
             (select ${users.homePins} from ${users} where ${users.id} = ${user}) as pins,
             ${RECURRING_COLUMN} as recurring,
             ${checkOffsColumn(user)} as "checkOffs",
             ${TASK_PASSAGES_COLUMN} as "taskPassages",
             ${lastAddedColumn(user)} as "lastAdded",
             ${TODAY_TASKS_COLUMN} as "todayTasks"
      from me`);
    const row = HOME_ROW.parse(rows[0]);
    keepRead(user, row.questIds, {
      secondsLeft: row.secondsLeft,
      ownReads: ["home-pins"],
    });
    return {
      today: row.today,
      pins: homePins(row.pins),
      streaks: toStreakGrimoires(row),
      taskPassages: toStreakTaskPassages(user, row),
      todayTasks: row.todayTasks,
    };
  });
}

export { readHome };

import { sql } from "drizzle-orm";
import type { HomeItems } from "@/domain/features/home/home-items.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import {
  HOME_GOALS_COLUMN,
  HOME_TASKS_COLUMN,
  homePartsColumn,
  itemRecordsColumn,
} from "@/server/features/home/home-item-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/goal-read-cache.ts";
import { CLOCK, clock, OPEN_IDS, openGoals } from "@/server/shared/db/open-goals.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

/** The items of someone's active goals, and when they worked on them. */
async function readMonitor(user: UserId): Promise<HomeItems> {
  "use cache";
  return await withAppErrors(
    "readMonitor",
    async () => {
      const [row] = await getDb()
        .with(clock(), openGoals(user))
        .select({
          secondsLeft: SOONEST_MIDNIGHT,
          goalIds: sql<readonly GoalId[]>`array(${OPEN_IDS})`,
          goals: HOME_GOALS_COLUMN,
          tasks: HOME_TASKS_COLUMN,
          parts: homePartsColumn(user),
          records: itemRecordsColumn(user),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("The Monitor page's read came back empty");
      }
      keepRead(user, row.goalIds, { secondsLeft: row.secondsLeft ?? undefined });
      return {
        goals: row.goals,
        tasks: row.tasks,
        parts: row.parts,
        records: row.records,
      };
    },
    user,
  );
}

export { readMonitor };

import { eq, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { HomeItems, ItemId } from "@/domain/features/home/home-items.ts";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { UsualPlace } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import {
  HOME_GOALS_COLUMN,
  HOME_TASKS_COLUMN,
  homePartsColumn,
  itemRecordsColumn,
} from "@/server/features/home/home-item-reads.ts";
import { snoozesColumn } from "@/server/features/inbox/snooze-reads.ts";
import { usualPlacesColumn } from "@/server/features/inbox/usual-order-reads.ts";
import { movesColumn, toMoveChoices } from "@/server/features/passages/passage-move-reads.ts";
import { HOME_PAGE, widgetPins } from "@/server/features/pins/widget-pins.ts";
import {
  lastAddedColumn,
  TASK_PASSAGES_COLUMN,
  toStreakTaskPassages,
} from "@/server/features/streaks/streak-add-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/goal-read-cache.ts";
import { CLOCK, clock, OPEN_IDS, openGoals } from "@/server/shared/db/open-goals.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface Home extends HomeItems {
  readonly pins: readonly HomePin[];
  readonly snoozes: readonly { readonly id: ItemId }[];
  readonly usualPlaces: readonly UsualPlace[];
  readonly taskPassages: StreakTaskPassages;
  readonly moveGoals: readonly MoveGoal[];
}

async function readHome(user: UserId, at?: Date): Promise<Home> {
  "use cache";
  return await withAppErrors(
    "readHome",
    async () => {
      const [row] = await getDb()
        .with(clock(databaseInstant(at)), openGoals(user))
        .select({
          secondsLeft: SOONEST_MIDNIGHT,
          goalIds: sql<readonly GoalId[]>`array(${OPEN_IDS})`,
          pins: sql`${new QueryBuilder()
            .select({ pins: users.homePins })
            .from(users)
            .where(eq(users.id, user))}`,
          goals: HOME_GOALS_COLUMN,
          tasks: HOME_TASKS_COLUMN,
          parts: homePartsColumn(user),
          records: itemRecordsColumn(user),
          snoozes: snoozesColumn(user),
          usualPlaces: usualPlacesColumn(user),
          taskPassages: TASK_PASSAGES_COLUMN,
          lastAdded: lastAddedColumn(user),
          moves: movesColumn(user),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("Home's read came back empty");
      }
      keepRead(user, row.goalIds, {
        secondsLeft: row.secondsLeft ?? undefined,
        ownReads: [HOME_PAGE.read, "snoozes"],
      });
      return {
        pins: widgetPins(HOME_PAGE, row.pins),
        goals: row.goals,
        tasks: row.tasks,
        parts: row.parts,
        records: row.records,
        snoozes: row.snoozes,
        usualPlaces: row.usualPlaces,
        taskPassages: toStreakTaskPassages(row.taskPassages, row.lastAdded),
        moveGoals: toMoveChoices(user, row.moves).choices,
      };
    },
    user,
  );
}

export type { Home };
export { readHome };

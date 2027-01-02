import { sql } from "drizzle-orm";
import type { HomeItems, ItemId } from "@/domain/features/home/home-items.ts";
import type { UsualPlace } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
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
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/goal-read-cache.ts";
import { CLOCK, clock, OPEN_IDS, openGoals } from "@/server/shared/db/open-goals.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface Home extends HomeItems {
  readonly snoozes: readonly { readonly id: ItemId }[];
  readonly usualPlaces: readonly UsualPlace[];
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
          goals: HOME_GOALS_COLUMN,
          tasks: HOME_TASKS_COLUMN,
          parts: homePartsColumn(user),
          records: itemRecordsColumn(user),
          snoozes: snoozesColumn(user),
          usualPlaces: usualPlacesColumn(user),
          moves: movesColumn(user),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("Home's read came back empty");
      }
      keepRead(user, row.goalIds, {
        secondsLeft: row.secondsLeft ?? undefined,
        ownReads: ["snoozes"],
      });
      return {
        goals: row.goals,
        tasks: row.tasks,
        parts: row.parts,
        records: row.records,
        snoozes: row.snoozes,
        usualPlaces: row.usualPlaces,
        moveGoals: toMoveChoices(user, row.moves).choices,
      };
    },
    user,
  );
}

export type { Home };
export { readHome };

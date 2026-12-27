import { eq, min, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type {
  InboxTaskAddress,
  OneOffTask,
} from "@/domain/features/inbox/inbox-task.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { homePins } from "@/server/features/home/home-pins.ts";
import { ONE_OFFS_COLUMN } from "@/server/features/inbox/one-off-reads.ts";
import { snoozesColumn } from "@/server/features/inbox/snooze-reads.ts";
import {
  movesColumn,
  toMoveChoices,
} from "@/server/features/passages/passage-move-reads.ts";
import { taskOrderColumn } from "@/server/features/priorities/priority-reads.ts";
import {
  lastAddedColumn,
  taskPassagesColumn,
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
  OPEN_IDS,
  openGrimoires,
} from "@/server/shared/db/open-grimoires.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface Home {
  readonly pins: readonly HomePin[];
  readonly streaks: readonly StreakGrimoire[];
  readonly oneOffs: readonly OneOffTask[];
  readonly snoozes: readonly InboxTaskAddress[];
  readonly order: readonly TaskId[];
  readonly taskPassages: StreakTaskPassages;
  readonly moveGrimoires: readonly MoveGrimoire[];
}

const SOONEST_MIDNIGHT = new QueryBuilder()
  .select({
    seconds: min(
      secondsToMidnight(CLOCK.only.now, OPEN_GRIMOIRES.columns.timeZone),
    ),
  })
  .from(OPEN_GRIMOIRES.table);

async function readHome(user: UserId, at?: Date): Promise<Home> {
  "use cache";
  return await withAppErrors(
    "readHome",
    async () => {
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
          oneOffs: ONE_OFFS_COLUMN,
          snoozes: snoozesColumn(user),
          order: taskOrderColumn(user),
          taskPassages: taskPassagesColumn(user),
          lastAdded: lastAddedColumn(user),
          moves: movesColumn(user),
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
        oneOffs: row.oneOffs,
        snoozes: row.snoozes,
        order: row.order,
        taskPassages: toStreakTaskPassages(row.taskPassages, row.lastAdded),
        moveGrimoires: toMoveChoices(user, row.moves).choices,
      };
    },
    user,
  );
}

export { readHome };

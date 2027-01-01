import { and, desc, eq, isNotNull, not, type SQL, sql } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import type { GoalEntry } from "@/domain/features/goals/goal-entry.ts";
import type { GoalPin } from "@/domain/features/goals/goal-pin.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { type FolioRow, folioColumn } from "@/server/features/goals/folio-columns.ts";
import { type Folio, toFolio } from "@/server/features/goals/folio-reads.ts";
import { lastActive } from "@/server/features/goals/goal-activity.ts";
import { goalFields, toGoal } from "@/server/features/goals/goal-reads.ts";
import { SHARING_COLUMNS } from "@/server/features/goals/goal-sharing.ts";
import {
  type PendingRows,
  pendingColumn,
  toPendingGoals,
} from "@/server/features/goals/pending-invitation-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { keepReadToday, secondsToMidnight } from "@/server/shared/db/goal-read-cache.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { checkedOffOnDate, dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo, passageOpenTo, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readWhen } from "@/server/shared/db/read-rows.ts";
import { goalPins } from "@/server/shared/db/tables/goal-pins.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { DEFAULT_TIME_ZONE } from "@/shared/constants/accounts.ts";

interface IndexRow {
  readonly goal:
    | (Parameters<typeof toGoal>[1] & {
        readonly lastActive: Date;
        readonly openTasks: number;
        readonly habitCount: number;
        readonly secondsLeft: number;
      })
    | null;
  readonly pin: {
    readonly position: number;
    readonly row: number | null;
    readonly shownPassageIds: readonly PassageId[] | null;
    readonly folio: FolioRow;
  } | null;
  readonly timeZone: string;
  readonly pending: PendingRows | null;
}

interface PinnedGoal {
  readonly pin: GoalPin;
  readonly folio: Folio;
}

interface GoalIndex {
  readonly entries: readonly GoalEntry[];
  readonly timeZone: string;
  readonly pinned: readonly PinnedGoal[];
  readonly pending: readonly PendingGoal[];
}

function countOpenTasks(user: UserId): SQL<number> {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  const open = getDb()
    .select({ count: sql`count(*)` })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.passageId))
    .where(
      and(
        eq(tasks.goalId, goals.id),
        taskOpenTo(user),
        passageOpenTo(user),
        eq(passages.type, "task"),
        not(checkedOffOnDate(today)),
      ),
    );
  return sql`(${open})`.mapWith(Number);
}

function countHabits(user: UserId): SQL<number> {
  const count = getDb()
    .select({ count: sql`count(*)` })
    .from(tasks)
    .where(and(eq(tasks.goalId, goals.id), taskOpenTo(user), tasks.recurring));
  return sql`(${count})`.mapWith(Number);
}

const SHOWN_PASSAGE_IDS: SQL<PassageId[] | null> = readWhen(
  isNotNull(goalPins.shownPassageIds),
  sql<PassageId[]>`to_json(array(${new QueryBuilder()
    .select({ id: passages.id })
    .from(passages)
    .innerJoin(
      sql`unnest(${goalPins.shownPassageIds}) with ordinality as selected(id, position)`,
      eq(passages.id, sql`selected.id`),
    )
    .where(eq(passages.goalId, goalPins.goalId))
    .orderBy(sql`selected.position`)
    .getSQL()}))`,
);

async function readIndexRows(user: UserId): Promise<IndexRow[]> {
  const db = getDb();
  const readers = alias(users, "readers");
  const pinned = db.$with("pinned").as(
    db
      .select({
        goalId: sql`${goals.id}`.as("pinned_goal_id"),
        position: goalPins.position,
        row: goalPins.row,
        shownPassageIds: SHOWN_PASSAGE_IDS.as("shown_passage_ids"),
        folio: folioColumn(user).as("folio"),
      })
      .from(goalPins)
      .innerJoin(goals, eq(goals.id, goalPins.goalId))
      .innerJoin(users, eq(users.id, goals.userId))
      .where(and(eq(goalPins.userId, user), isActiveFor(user), goalOpenTo(user))),
  );
  return await db
    .with(pinned)
    .select({
      goal: {
        ...goalFields(user),
        ...SHARING_COLUMNS,
        lastActive: lastActive(user).as("last_active"),
        openTasks: countOpenTasks(user),
        habitCount: countHabits(user),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
      },
      pin: {
        position: pinned.position,
        row: pinned.row,
        shownPassageIds: pinned.shownPassageIds,
        folio: pinned.folio,
      },
      timeZone: readers.timeZone,
      pending: pendingColumn(user),
    })
    .from(readers)
    .leftJoin(goals, goalOpenTo(user))
    .leftJoin(users, eq(users.id, goals.userId))
    .leftJoin(pinned, eq(pinned.goalId, goals.id))
    .where(eq(readers.id, user))
    .orderBy(sql`last_active desc`, desc(goals.id));
}

function toPinned(
  goal: { readonly id: GoalId; readonly name: string },
  { pin }: IndexRow,
): { readonly position: number; readonly pinned: PinnedGoal }[] {
  if (pin === null) {
    return [];
  }
  return [
    {
      position: pin.position,
      pinned: {
        pin: {
          id: goal.id,
          row: pin.row,
          shownPassageIds: pin.shownPassageIds,
        },
        folio: toFolio(goal.id, pin.folio),
      },
    },
  ];
}

async function readGoalIndex(user: UserId): Promise<GoalIndex> {
  "use cache";
  return await withAppErrors(
    "readGoalIndex",
    async () => {
      const rows = await readIndexRows(user);
      const pending = toPendingGoals(rows);
      const found = rows.flatMap((row) => {
        if (row.goal === null) {
          return [];
        }
        const { lastActive: active, openTasks, habitCount } = row.goal;
        const goal = toGoal(user, row.goal);
        return [
          {
            entry: { goal, lastActive: active, openTasks, habitCount },
            secondsLeft: row.goal.secondsLeft,
            pinned: toPinned(goal, row),
          },
        ];
      });
      keepReadToday(
        user,
        found.map(({ entry, secondsLeft }) => ({
          id: entry.goal.id,
          secondsLeft,
        })),
        pending.map(({ goalId }) => goalId),
        ["goal-pins"],
      );
      return {
        entries: found.map(({ entry }) => entry),
        pinned: found
          .flatMap(({ pinned }) => pinned)
          .toSorted((left, right) => left.position - right.position)
          .map(({ pinned }) => pinned),
        pending,
        timeZone: rows[0]?.timeZone ?? DEFAULT_TIME_ZONE,
      };
    },
    user,
  );
}

export { readGoalIndex };

import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { TALLY_DAY_FIELDS } from "@/server/features/tallies/tally-reads.ts";
import { checkOffDay } from "@/server/shared/db/goal-today.ts";
import {
  checkOffInGoalOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const CHECK_OFF_DAY: SQL<string> = checkOffDay(sql`${users.timeZone}`);

const CHECK_OFF_DAY_FIELDS = {
  date: sql<LocalDate>`${CHECK_OFF_DAY}::text`,
  times: sql<number>`count(*)::integer`,
} as const;

/** The day that the task which the query reads was added, or became a habit. */
const SINCE: SQL<LocalDate> = sql<LocalDate>`(greatest(${tasks.createdAt}, ${tasks.recurringSince}) at time zone ${users.timeZone})::date::text`;

/** Every day on which someone checked off the task that the query reads, oldest first. */
function checkOffsColumn(user: UserId): SQL<ItemHistory["checkOffs"]> {
  return readRows(CHECK_OFF_DAY_FIELDS, (select) =>
    select
      .from(events)
      .where(
        and(
          eq(events.goalId, tasks.goalId),
          eq(events.source, sql`${tasks.taskNumber}::text`),
          checkOffInGoalOpenTo(user),
        ),
      )
      .groupBy(CHECK_OFF_DAY)
      .orderBy(CHECK_OFF_DAY),
  );
}

/** The task of the goal that the query reads, if the goal has it. */
function isItem(user: UserId, id: string): SQL | undefined {
  return and(eq(tasks.id, sql`${id}::uuid`), eq(tasks.goalId, goals.id), taskOpenTo(user));
}

/** The collection that the item is in. */
function itemCollection(user: UserId, id: string): SQL {
  return sql`(${new QueryBuilder()
    .select({ passageId: tasks.passageId })
    .from(tasks)
    .where(isItem(user, id))})`;
}

function itemColumn(user: UserId, id: string): SQL<(Task & ItemHistory) | null> {
  const row = readObject({
    ...TASK_FIELDS,
    since: SINCE,
    checkOffs: checkOffsColumn(user),
    totals: readRows(TALLY_DAY_FIELDS, (select) =>
      select
        .from(tallyDays)
        .where(and(eq(tallyDays.taskId, tasks.id), tallyDayOpenTo(user)))
        .orderBy(tallyDays.localDate),
    ),
  });
  return sql`(${new QueryBuilder().select({ item: row }).from(tasks).where(isItem(user, id))})`.mapWith(
    row.decoder,
  );
}

/** The goal that has this part or item now, if the person can open it. */
function currentGoal(user: UserId, id: PassageId | Task["id"]): SQL<GoalId | null> {
  const part = new QueryBuilder()
    .select({ goalId: passages.goalId })
    .from(passages)
    .where(and(eq(passages.id, sql`${id}::uuid`), passageOpenTo(user)));
  const item = new QueryBuilder()
    .select({ goalId: tasks.goalId })
    .from(tasks)
    .where(and(eq(tasks.id, sql`${id}::uuid`), taskOpenTo(user)));
  return sql<GoalId | null>`coalesce((${part}), (${item}))`;
}

export { CHECK_OFF_DAY_FIELDS, checkOffsColumn, currentGoal, itemCollection, itemColumn, SINCE };

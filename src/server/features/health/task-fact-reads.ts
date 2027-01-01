import { and, eq, gte, isNotNull, type SQL, sql, type WithSubquery } from "drizzle-orm";
import type { WatchedTask } from "@/domain/features/health/health.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import { checkedOffOnDate, checkOffDay } from "@/server/shared/db/goal-today.ts";
import { inActiveGoal, inOpenGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { type StatementPart, statementPart } from "@/server/shared/db/statement-part.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const GOAL: typeof OPEN_GOALS.columns = OPEN_GOALS.columns;

const LONGEST_PERIOD_DAYS = 31;

const CHECK_OFF_DAY_FIELDS = {
  goalId: events.goalId,
  source: events.source,
  days: sql<readonly string[]>`array_agg(${checkOffDay(GOAL.timeZone)}::text)`,
} as const;

const CHECK_OFF_DAYS: StatementPart<typeof CHECK_OFF_DAY_FIELDS> = statementPart(
  "check_off_days",
  CHECK_OFF_DAY_FIELDS,
);

const CHECK_OFF_DAY_PARTS: readonly WithSubquery[] = [
  CHECK_OFF_DAYS.as((select) =>
    select
      .from(events)
      .innerJoin(OPEN_GOALS.table, eq(events.goalId, GOAL.id))
      .where(
        and(
          inActiveGoal(events.goalId),
          eq(events.event, "checking-off"),
          gte(
            events.gainedAt,
            sql`${ME.only.since} - make_interval(days => ${LONGEST_PERIOD_DAYS})`,
          ),
        ),
      )
      .groupBy(events.goalId, events.source),
  ),
];

const TASK_FACT_FIELDS = {
  goalId: GOAL.id,
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  days: tasks.days,
  aimTimes: tasks.aimTimes,
  recurringSince: tasks.recurringSince,
  scheduledSince: tasks.scheduledSince,
  createdAt: tasks.createdAt,
  timeZone: GOAL.timeZone,
  watchedFrom: sql`greatest(${ME.only.since}, ${goalMembers.joinedAt}, ${tasks.movedAt})`.mapWith(
    goalMembers.joinedAt,
  ),
  done: sql<boolean>`coalesce(${checkedOffOnDate(GOAL.today)}, false)`,
  active: sql<boolean>`${GOAL.status} = 'active'`,
  checkOffDays: sql<
    readonly string[]
  >`case when ${tasks.recurring} then coalesce(${CHECK_OFF_DAYS.columns.days}, '{}') else '{}' end`,
} as const;

type TaskFactRow = Row<typeof TASK_FACT_FIELDS>;

function tasksColumn(user: UserRef): SQL<readonly TaskFactRow[]> {
  return readRows(TASK_FACT_FIELDS, (select) =>
    select
      .from(tasks)
      .innerJoin(OPEN_GOALS.table, eq(tasks.goalId, GOAL.id))
      .leftJoin(goalMembers, and(eq(goalMembers.goalId, GOAL.id), eq(goalMembers.userId, user)))
      .leftJoin(
        CHECK_OFF_DAYS.table,
        and(
          eq(CHECK_OFF_DAYS.columns.goalId, GOAL.id),
          eq(CHECK_OFF_DAYS.columns.source, sql`${tasks.taskNumber}::text`),
        ),
      )
      .where(and(inOpenGoal(tasks.goalId), isNotNull(tasks.taskNumber))),
  );
}

function watchedTasksOf(rows: readonly TaskFactRow[]): readonly WatchedTask[] {
  return rows.map(
    ({ goalId, number, recurring, cadence, recurringSince, scheduledSince, ...task }) => ({
      ...task,
      key: `${goalId} ${number}`,
      cadence: recurring ? cadence : undefined,
      recurringSince: recurringSince ?? undefined,
      scheduledSince: scheduledSince ?? undefined,
    }),
  );
}

export { CHECK_OFF_DAY_PARTS, tasksColumn, watchedTasksOf };

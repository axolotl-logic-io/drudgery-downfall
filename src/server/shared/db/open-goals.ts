import { and, eq, type SQL, type SQLWrapper, sql, type WithSubquery } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { goalStatusFor } from "@/server/shared/db/goal-status-for.ts";
import { dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import type { NamedSelect } from "@/server/shared/db/read-rows.ts";
import { isAnyOf, type StatementPart, statementPart } from "@/server/shared/db/statement-part.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const owner = alias(users, "owner");

const CLOCK: StatementPart<{ readonly now: SQL<Date> }> = statementPart("clock", {
  now: sql`date_trunc('milliseconds', moment.at)`.mapWith(users.createdAt),
});

function clock(instant: SQL = databaseInstant()): WithSubquery {
  return CLOCK.as((select) => select.from(sql`(select ${instant} as at) as moment`));
}

const OPEN_FIELDS = {
  id: goals.id,
  name: goals.name,
  status: sql<GoalStatus>`${goals.status}`,
  createdAt: goals.createdAt,
  timeZone: owner.timeZone,
  today: dateInTimeZone(CLOCK.only.now, sql`${owner.timeZone}`),
} as const;

// `openGoals` gives the status that the goal has for one person.
const OPEN_GOALS: StatementPart<typeof OPEN_FIELDS> = statementPart("open_goal", OPEN_FIELDS);

function openGoals(user: UserId): WithSubquery {
  const fields = { ...OPEN_FIELDS, status: goalStatusFor(user) };
  return statementPart("open_goal", fields).as((select) =>
    select.from(goals).innerJoin(owner, eq(owner.id, goals.userId)).where(goalOpenTo(user)),
  );
}

const OPEN_IDS = new QueryBuilder().select({ id: OPEN_GOALS.columns.id }).from(OPEN_GOALS.table);

function inOpenGoal(goalId: SQLWrapper): SQL<boolean> {
  return isAnyOf(goalId, OPEN_IDS);
}

function inActiveGoal(goalId: SQLWrapper): SQL<boolean> {
  return isAnyOf(
    goalId,
    new QueryBuilder()
      .select({ id: OPEN_GOALS.columns.id })
      .from(OPEN_GOALS.table)
      .where(eq(OPEN_GOALS.columns.status, "active")),
  );
}

function activeTasks(
  select: NamedSelect,
  matches: SQLWrapper | undefined,
  first: readonly SQL[] = [],
): SQLWrapper {
  return select
    .from(tasks)
    .innerJoin(OPEN_GOALS.table, eq(tasks.goalId, OPEN_GOALS.columns.id))
    .innerJoin(passages, eq(passages.id, tasks.passageId))
    .where(and(inActiveGoal(tasks.goalId), matches))
    .orderBy(
      ...first,
      OPEN_GOALS.columns.createdAt,
      OPEN_GOALS.columns.id,
      passages.position,
      tasks.position,
      tasks.id,
    );
}

export { activeTasks, CLOCK, clock, inActiveGoal, inOpenGoal, OPEN_GOALS, OPEN_IDS, openGoals };

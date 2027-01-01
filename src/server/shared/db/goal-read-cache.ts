import { min, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { CLOCK, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { goalOpenTo, goalPendingFor } from "@/server/shared/db/owner-scope.ts";
import { keepRead, type OwnRead } from "@/server/shared/db/read-cache.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

function secondsToMidnight(instant: SQL, timeZone: SQLWrapper): SQL<number> {
  return sql<number>`greatest(1, ceil(extract(epoch from ((date_trunc('day', ${instant} at time zone ${timeZone}) + interval '1 day') at time zone ${timeZone}) - ${instant})))::int`;
}

const SOONEST_MIDNIGHT: SQL<number | null> = sql`${new QueryBuilder()
  .select({
    seconds: min(secondsToMidnight(CLOCK.only.now, OPEN_GOALS.columns.timeZone)),
  })
  .from(OPEN_GOALS.table)}`;

interface OpenGoal {
  readonly id: GoalId;
  readonly secondsLeft: number;
}

function soonestMidnight(open: readonly OpenGoal[]): number | undefined {
  if (open.length === 0) {
    return undefined;
  }
  return Math.min(...open.map(({ secondsLeft }) => secondsLeft));
}

function keepReadToday(
  user: UserId,
  rows: readonly OpenGoal[],
  pending: readonly GoalId[] = [],
  ownReads: readonly OwnRead[] = [],
): void {
  keepRead(user, [...rows.map(({ id }) => id), ...pending], {
    secondsLeft: soonestMidnight(rows),
    ownReads,
  });
}

function accountGoalIds(user: UserId): SQL<GoalId[]> {
  const affected = getDb()
    .select({ id: goals.id })
    .from(goals)
    .where(or(goalOpenTo(user), goalPendingFor(user)));
  return sql<GoalId[]>`array(${affected})`;
}

export { accountGoalIds, keepReadToday, SOONEST_MIDNIGHT, secondsToMidnight };

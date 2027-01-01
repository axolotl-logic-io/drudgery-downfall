import { and, eq, exists, isNull, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { goalPostponements } from "@/server/shared/db/tables/goal-postponements.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

function isPostponedFor(user: UserId | SQLWrapper): SQL {
  return exists(
    new QueryBuilder()
      .select({ id: goalPostponements.id })
      .from(goalPostponements)
      .where(
        and(
          eq(goalPostponements.goalId, goals.id),
          eq(goalPostponements.userId, user),
          isNull(goalPostponements.endedAt),
        ),
      ),
  );
}

/** The goal's status for one person. Reads the `goals` table of the query that it is in. */
function goalStatusFor(user: UserRef): SQL<GoalStatus> {
  return sql<GoalStatus>`case
    when ${goals.status} = 'active' and ${isPostponedFor(user)} then 'postponed'
    else ${goals.status}
  end`;
}

function isActiveFor(user: UserId | SQLWrapper): SQL<boolean> {
  return sql<boolean>`(${goals.status} = 'active' and not ${isPostponedFor(user)})`;
}

export { goalStatusFor, isActiveFor };

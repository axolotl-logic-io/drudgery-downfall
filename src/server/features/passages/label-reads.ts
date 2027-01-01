import { and, eq, exists, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { labelOpenTo } from "@/server/shared/db/owner-scope.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

/**
 * Whether the ID is a label of the goal that the query reads. Before goals had
 * fixed collections, each label was a list with an address of its own.
 */
function isGoalLabel(user: UserId, id: string): SQL<boolean> {
  return sql<boolean>`${exists(
    new QueryBuilder()
      .select({ id: goalLabels.id })
      .from(goalLabels)
      .where(
        and(
          eq(goalLabels.id, sql`${id}::uuid`),
          eq(goalLabels.goalId, goals.id),
          labelOpenTo(user),
        ),
      ),
  )}`;
}

export { isGoalLabel };

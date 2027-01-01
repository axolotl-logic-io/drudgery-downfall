import { and, eq, exists, not, or, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { isShownKind, labelOpenTo } from "@/server/shared/db/owner-scope.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

/**
 * Whether the ID is something in the goal that had a page in an earlier
 * release: a label, or a part of a kind that the site no longer shows, or an
 * item of such a part. The query that uses this checks who can open the goal.
 */
function isOldAddress(user: UserId, id: string): SQL<boolean> {
  const address = sql`${id}::uuid`;
  const label = new QueryBuilder()
    .select({ id: goalLabels.id })
    .from(goalLabels)
    .where(and(eq(goalLabels.id, address), eq(goalLabels.goalId, goals.id), labelOpenTo(user)));
  const hidden = new QueryBuilder()
    .select({ id: passages.id })
    .from(passages)
    .leftJoin(tasks, and(eq(tasks.passageId, passages.id), eq(tasks.id, address)))
    .where(
      and(
        eq(passages.goalId, goals.id),
        not(isShownKind()),
        or(eq(passages.id, address), eq(tasks.id, address)),
      ),
    );
  return sql<boolean>`(${exists(label)} or ${exists(hidden)})`;
}

export { isOldAddress };

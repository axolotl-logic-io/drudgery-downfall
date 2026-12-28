import { and, desc, eq, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { NEW_PRIORITY } from "@/shared/constants/priorities.ts";

/** Ignores the ratings of an account that has Prioritize off. */
function byPriority(user: UserId, itemId: SQLWrapper): SQL {
  const latest = new QueryBuilder()
    .select({ rating: priorityMatches.rating })
    .from(priorityMatches)
    .innerJoin(
      users,
      and(eq(users.id, priorityMatches.userId), users.isPrioritizeOn),
    )
    .where(
      and(eq(priorityMatches.userId, user), eq(priorityMatches.itemId, itemId)),
    )
    .orderBy(desc(priorityMatches.id))
    .limit(1);
  return sql`coalesce((${latest}), ${NEW_PRIORITY.rating}) desc`;
}

/** Leaves tallies, which have no number and are never rated, in their own order. */
function byTaskPriority(user: UserId): SQL {
  return byPriority(
    user,
    sql`case when ${tasks.taskNumber} is not null then ${tasks.id} end`,
  );
}

export { byPriority, byTaskPriority };

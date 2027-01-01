import { and, asc, eq, type SQL, sql } from "drizzle-orm";
import type { GoalToReview } from "@/domain/features/goals/goal-review.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import type { PASSAGE_KINDS } from "@/shared/constants/passages.ts";

interface GoalStanding {
  readonly active: number;
  /** Whether the person has to choose their goals before they go on. */
  readonly needsReview: boolean;
}

async function readGoalStanding(user: UserId): Promise<GoalStanding> {
  "use cache";
  return await withAppErrors(
    "readGoalStanding",
    async () => {
      const rows = await getDb()
        .select({
          id: goals.id,
          active: isActiveFor(user),
          hasWhy: sql<boolean>`coalesce(btrim(${goals.motivation}), '') <> ''`,
        })
        .from(goals)
        .where(goalOpenTo(user));
      keepRead(
        user,
        rows.map(({ id }) => id),
      );
      const active = rows.filter((row) => row.active);
      return {
        active: active.length,
        needsReview: active.length > ACTIVE_GOALS_MAX || active.some(({ hasWhy }) => !hasWhy),
      };
    },
    user,
  );
}

function countPassages(type: (typeof PASSAGE_KINDS)[number]): SQL<number> {
  const count = getDb()
    .select({ count: sql`count(*)` })
    .from(passages)
    .where(and(eq(passages.goalId, goals.id), eq(passages.type, type)));
  return sql`(${count})`.mapWith(Number);
}

function countItems(type: ListPassageKind): SQL<number> {
  const count = getDb()
    .select({ count: sql`count(*)` })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.passageId))
    .where(and(eq(tasks.goalId, goals.id), eq(passages.type, type)));
  return sql`(${count})`.mapWith(Number);
}

/** The person's active goals. The review page isn't cached, because it is seen once. */
async function readGoalsToReview(user: UserId): Promise<readonly GoalToReview[]> {
  return await withAppErrors(
    "readGoalsToReview",
    () =>
      getDb()
        .select({
          id: goals.id,
          name: goals.name,
          motivation: sql<string>`coalesce(${goals.motivation}, '')`,
          tasks: countItems("task"),
          habits: countItems("habit"),
          tallies: countItems("tally"),
          essays: countPassages("essay"),
          lists: countPassages("zotero-collection"),
        })
        .from(goals)
        .where(and(goalOpenTo(user), isActiveFor(user)))
        .orderBy(asc(goals.createdAt), asc(goals.id)),
    user,
  );
}

export { readGoalStanding, readGoalsToReview };

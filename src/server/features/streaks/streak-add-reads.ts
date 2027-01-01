import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  StreakTaskPassage,
  StreakTaskPassages,
} from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { inActiveGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const TASK_PASSAGE_FIELDS = {
  goalId: OPEN_GOALS.columns.id,
  goalName: OPEN_GOALS.columns.name,
  id: passages.id,
} as const;

const TASK_PASSAGES_COLUMN: SQL<readonly StreakTaskPassage[]> = readRows(
  TASK_PASSAGE_FIELDS,
  (select) =>
    select
      .from(passages)
      .innerJoin(OPEN_GOALS.table, eq(passages.goalId, OPEN_GOALS.columns.id))
      .where(and(inActiveGoal(passages.goalId), eq(passages.type, "habit")))
      .orderBy(OPEN_GOALS.columns.createdAt, OPEN_GOALS.columns.id),
);

function lastAddedColumn(user: UserId): SQL<PassageId | null> {
  return sql`${new QueryBuilder()
    .select({ passageId: tasks.passageId })
    .from(tasks)
    .innerJoin(
      events,
      and(
        eq(events.source, sql`${tasks.id}::text`),
        eq(events.goalId, tasks.goalId),
        eq(events.event, "adding"),
        eventOwnedBy(user),
      ),
    )
    .where(and(tasks.recurring, taskOpenTo(user)))
    .orderBy(desc(events.recordedAt), desc(tasks.id))
    .limit(1)}`;
}

function toStreakTaskPassages(
  choices: readonly StreakTaskPassage[],
  lastAdded: PassageId | null,
): StreakTaskPassages {
  const offered = choices.find(({ id }) => id === lastAdded) ?? choices[0];
  return { choices, defaultId: offered?.id };
}

export { lastAddedColumn, TASK_PASSAGE_FIELDS, TASK_PASSAGES_COLUMN, toStreakTaskPassages };

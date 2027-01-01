import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { Label } from "@/domain/features/passages/label.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { orNull, readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const LABEL_FIELDS = {
  id: goalLabels.id,
  name: goalLabels.name,
  position: goalLabels.position,
} as const;

const LABEL_ROW: SQL<Label> = readObject(LABEL_FIELDS);

/** The label of the task that the query reads. */
const TASK_LABEL: SQL<Label | null> = orNull(
  sql`(${new QueryBuilder()
    .select({ label: LABEL_ROW })
    .from(goalLabels)
    .where(eq(goalLabels.id, tasks.labelId))})`.mapWith(LABEL_ROW.decoder),
);

/** The labels of the goal that the query reads. */
const GOAL_LABELS: SQL<readonly Label[]> = readRows(LABEL_FIELDS, (select) =>
  select
    .from(goalLabels)
    .where(eq(goalLabels.goalId, goals.id))
    .orderBy(goalLabels.position, goalLabels.id),
);

/**
 * The collection that a label's items are in, in the goal that the query
 * reads. Before goals had fixed collections, each label was a list with an
 * address of its own.
 */
function labelCollection(user: UserId, labelId: string): SQL<PassageId | null> {
  return sql`(${new QueryBuilder()
    .select({ passageId: tasks.passageId })
    .from(tasks)
    .where(
      and(eq(tasks.labelId, sql`${labelId}::uuid`), eq(tasks.goalId, goals.id), taskOpenTo(user)),
    )
    .orderBy(tasks.position, tasks.id)
    .limit(1)})`.mapWith((passageId: PassageId | null) => passageId);
}

export { GOAL_LABELS, LABEL_FIELDS, labelCollection, TASK_LABEL };

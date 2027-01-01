import { and, eq, exists, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { Label } from "@/domain/features/passages/label.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { labelOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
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
const TASK_LABEL: SQL<Label | null> = sql`(${new QueryBuilder()
  .select({ label: LABEL_ROW })
  .from(goalLabels)
  .where(eq(goalLabels.id, tasks.labelId))})`
  .mapWith(LABEL_ROW.decoder)
  .nullable();

/** The labels of the goal that the query reads. */
const GOAL_LABELS: SQL<readonly Label[]> = readRows(LABEL_FIELDS, (select) =>
  select
    .from(goalLabels)
    .where(eq(goalLabels.goalId, goals.id))
    .orderBy(goalLabels.position, goalLabels.id),
);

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

export { GOAL_LABELS, isGoalLabel, LABEL_FIELDS, TASK_LABEL };

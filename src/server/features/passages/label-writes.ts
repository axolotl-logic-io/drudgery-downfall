import { and, eq, ne, type SQL, sql } from "drizzle-orm";
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { nameKey } from "@/server/shared/db/name-key.ts";
import { labelOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";

interface LabelAddress {
  readonly goalId: GoalId;
  readonly labelId: LabelId;
}

type RenamedLabel = WriteResult | { readonly kind: "name-taken"; readonly name: string };

function hasName(goalId: GoalId, name: string): SQL | undefined {
  return and(eq(goalLabels.goalId, goalId), eq(nameKey(goalLabels.name), nameKey(name)));
}

/**
 * The goal's label with this name. It makes the label when the goal has none.
 * The caller holds the goal's lock and has checked that the person can open it.
 */
async function labelNamed(
  tx: Transaction,
  goalId: GoalId,
  name: string | null,
): Promise<LabelId | null> {
  if (name === null) {
    return null;
  }
  const [found] = await tx
    .select({ id: goalLabels.id })
    .from(goalLabels)
    .where(hasName(goalId, name));
  if (found !== undefined) {
    return found.id;
  }
  const [made] = await tx
    .insert(goalLabels)
    .values({
      goalId,
      name,
      position: sql`(
        select coalesce(max(position) + 1, 0) from goal_labels where goal_id = ${goalId}
      )`,
    })
    .returning({ id: goalLabels.id });
  return made?.id ?? null;
}

function renameLabel(
  user: UserId,
  { goalId, labelId }: LabelAddress,
  name: string,
): Promise<RenamedLabel> {
  const changed = { goals: [goalId] };
  return saveChange({ name: "renameLabel", user, changed }, async (tx): Promise<RenamedLabel> => {
    if ((await lockGoals(tx, user, [goalId])) === undefined) {
      return { kind: "missing" };
    }
    const [same] = await tx
      .select({ name: goalLabels.name })
      .from(goalLabels)
      .where(and(hasName(goalId, name), ne(goalLabels.id, labelId)));
    if (same !== undefined) {
      return { kind: "name-taken", name: same.name };
    }
    const renamed = await tx
      .update(goalLabels)
      .set({ name })
      .where(and(eq(goalLabels.id, labelId), eq(goalLabels.goalId, goalId), labelOpenTo(user)))
      .returning({ id: goalLabels.id });
    return { kind: renamed.length === 0 ? "missing" : "saved" };
  });
}

/** Removes a label. Its items stay, without a label. */
function removeLabel(user: UserId, { goalId, labelId }: LabelAddress): Promise<WriteResult> {
  const changed = { goals: [goalId] };
  return saveChange({ name: "removeLabel", user, changed }, async (tx): Promise<WriteResult> => {
    if ((await lockGoals(tx, user, [goalId])) === undefined) {
      return { kind: "missing" };
    }
    const removed = await tx
      .delete(goalLabels)
      .where(and(eq(goalLabels.id, labelId), eq(goalLabels.goalId, goalId), labelOpenTo(user)))
      .returning({ id: goalLabels.id });
    return { kind: removed.length === 0 ? "missing" : "saved" };
  });
}

export { labelNamed, removeLabel, renameLabel };

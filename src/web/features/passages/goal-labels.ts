import type { Label } from "@/domain/features/passages/label.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

function goalLabels(goals: readonly MoveGoal[], goalId: GoalId): readonly Label[] {
  return goals.find(({ id }) => id === goalId)?.labels ?? [];
}

export { goalLabels };

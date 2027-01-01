import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface MoveGoal {
  readonly id: GoalId;
  readonly name: string;
  readonly active: boolean;
  readonly sharing: GoalSharing;
  readonly nextTaskNumber: number;
  readonly passages: readonly Passage[];
  readonly labels: readonly Label[];
}

export type { MoveGoal };

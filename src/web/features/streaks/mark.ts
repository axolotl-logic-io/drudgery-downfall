import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface Mark extends MarkChange {
  readonly goalId: GoalId;
}

export type { Mark };

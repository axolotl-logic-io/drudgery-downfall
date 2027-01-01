import type { GoalId } from "@/domain/shared/ids.ts";

/** An active goal, as the My goals widget shows it. */
interface GoalSummary {
  readonly id: GoalId;
  readonly name: string;
  readonly motivation: string | null;
  /** On how many of the last seven days someone worked toward the goal. */
  readonly activeDays: number;
}

export type { GoalSummary };

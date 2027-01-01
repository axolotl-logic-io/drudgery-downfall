import type { Goal } from "@/domain/features/goals/goal.ts";

interface GoalEntry {
  readonly goal: Goal;
  readonly lastActive: Date;
  readonly openTasks: number;
  readonly habitCount: number;
}

export type { GoalEntry };

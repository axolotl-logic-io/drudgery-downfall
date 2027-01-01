import type { GoalEntry } from "@/domain/features/goals/goal-entry.ts";

interface GoalListEntry extends GoalEntry {
  readonly activity: string;
}

export type { GoalListEntry };

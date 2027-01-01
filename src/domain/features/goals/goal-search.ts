import type { Goal } from "@/domain/features/goals/goal.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";

type GoalSearchGoal = Pick<Goal, "id" | "name" | "status" | "sharing">;

interface PassageMatch {
  readonly goal: GoalSearchGoal;
  readonly passage: Passage;
  readonly matches: readonly TaskId[];
  readonly contents: readonly Task[];
  readonly moveGoals: readonly MoveGoal[];
}

interface GoalSearch {
  readonly goals: readonly GoalSearchGoal[];
  readonly passages: readonly PassageMatch[];
}

export type { GoalSearch, GoalSearchGoal, PassageMatch };

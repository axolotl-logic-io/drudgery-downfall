import { z } from "zod";
import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import { type ListPassage, PASSAGE_ID, TASK_TEXT } from "@/domain/features/passages/passage.ts";
import { SCHEDULE } from "@/domain/features/schedules/schedule.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { GOAL_ID, type GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

interface QuickAddGoal {
  readonly id: GoalId;
  readonly name: string;
  readonly sharing: GoalSharing;
  readonly passages: readonly ListPassage[];
  /** The date in the time zone of the goal's owner. */
  readonly today: LocalDate;
}

interface QuickAddGoals extends SavedAction {
  readonly goals: readonly QuickAddGoal[];
}

const QUICK_ADD_REQUEST = z.object({
  goalId: GOAL_ID,
  passageId: PASSAGE_ID,
  text: TASK_TEXT,
  schedule: SCHEDULE.optional(),
  checkedOff: z.boolean().optional(),
});

type QuickAddRequest = z.infer<typeof QUICK_ADD_REQUEST>;

export type { QuickAddGoal, QuickAddGoals, QuickAddRequest };
export { QUICK_ADD_REQUEST };

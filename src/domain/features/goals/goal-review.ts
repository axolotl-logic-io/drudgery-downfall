import { z } from "zod";
import { MOTIVATION, MOTIVATION_DRAFT } from "@/domain/features/goals/goal-motivation.ts";
import { GOAL_ID, type GoalId } from "@/domain/shared/ids.ts";

const GOAL_CHOICE = z.discriminatedUnion("status", [
  z.object({ goalId: GOAL_ID, status: z.literal("active"), motivation: MOTIVATION }),
  z.object({
    goalId: GOAL_ID,
    status: z.enum(["postponed", "completed", "deleted"]),
    motivation: MOTIVATION_DRAFT,
  }),
]);

/** What a person decides about one goal on the review page. */
type GoalChoice = z.infer<typeof GOAL_CHOICE>;

interface GoalToReview {
  readonly id: GoalId;
  readonly name: string;
  readonly motivation: string;
  readonly tasks: number;
  readonly habits: number;
  readonly tallies: number;
  readonly essays: number;
  readonly lists: number;
}

export type { GoalChoice, GoalToReview };
export { GOAL_CHOICE };

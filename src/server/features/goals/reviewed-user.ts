import { redirect } from "next/navigation";
import type { User } from "@/domain/features/accounts/user.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGoalStanding } from "@/server/features/goals/goal-review-reads.ts";
import { REVIEW_PATH } from "@/shared/constants/routes.ts";

/**
 * Answers the signed-in user, once their goals are in order. Someone with more
 * than five active goals, or with an active goal that has no why, goes to the
 * review page first. Server Actions and Settings don't ask for this.
 */
async function requireReviewedUser(): Promise<User> {
  const user = await requireUser();
  if ((await readGoalStanding(user.id)).needsReview) {
    redirect(REVIEW_PATH);
  }
  return user;
}

export { requireReviewedUser };

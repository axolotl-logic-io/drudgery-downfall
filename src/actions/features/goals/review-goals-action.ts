"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { GOAL_CHOICE } from "@/domain/features/goals/goal-review.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { reviewGoals } from "@/server/features/goals/goal-review-writes.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { HOME_PATH } from "@/shared/constants/routes.ts";

const REVIEW = z.object({ choices: z.array(GOAL_CHOICE).min(1) });

const reviewGoalsAction: UserAction<z.input<typeof REVIEW>, ActionProblem> = userAction(
  {
    name: "goal.review",
    schema: REVIEW,
    failed: "review.failed",
    invalid: "review.invalid",
  },
  async ({ t, user, record, refuse }, { choices }) => {
    const { kind } = await reviewGoals(user.id, choices);
    if (kind === "missing") {
      return refuse(kind, t("review.outdated"));
    }
    if (kind === "limited") {
      return refuse(kind, t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }));
    }
    record.saved();
    return redirect(HOME_PATH, RedirectType.replace);
  },
);

export { reviewGoalsAction };

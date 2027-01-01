"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { goalNameProblem } from "@/actions/features/goals/goal-name-problem.ts";
import { goalWhyProblem } from "@/actions/features/goals/goal-why-problem.ts";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { MOTIVATION } from "@/domain/features/goals/goal-motivation.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import { GOAL_STATUS } from "@/domain/features/goals/goal-status.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { changeGoalStatus, startGoal } from "@/server/features/goals/goal-writes.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

const START_REQUEST = z.object({
  submissionId: z.uuid(),
  name: GOAL_NAME,
  motivation: MOTIVATION,
});
const STATUS_REQUEST = z.object({
  goalId: GOAL_ID,
  status: GOAL_STATUS,
});

function startProblem(t: Translate, error: z.ZodError): InvalidInput {
  switch (error.issues[0]?.path[0]) {
    case "name":
      return goalNameProblem(t, error);
    case "motivation":
      return goalWhyProblem(t, error);
    default:
      return { text: t("newGoal.invalid"), reason: "invalid-input" };
  }
}

const startGoalAction: UserAction<z.input<typeof START_REQUEST>, ActionProblem> = userAction(
  {
    name: "goal.create",
    schema: START_REQUEST,
    failed: "newGoal.failed",
    invalid: startProblem,
  },
  async ({ t, user, record, refuse }, details) => {
    const started = await startGoal(user.id, {
      ...details,
      habits: [t("newGoal.habits.makeProgress"), t("newGoal.habits.makeEasier")],
    });
    if (started.kind === "limited") {
      return refuse("limited", t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }));
    }
    record.at({ goalId: started.id });
    record.saved();
    return redirect(goalPath(started.id), RedirectType.push);
  },
);

const changeGoalStatusAction: UserAction<z.infer<typeof STATUS_REQUEST>> = userAction(
  {
    name: "goal.change-status",
    schema: STATUS_REQUEST,
    failed: "goalStatus.failed",
    invalid: "goal.unavailable",
  },
  async ({ t, user, refuse }, { goalId, status }) => {
    const { kind } = await changeGoalStatus(user.id, goalId, status);
    if (kind === "missing") {
      return refuse(kind, t("goal.unavailable"));
    }
    if (kind === "limited") {
      return refuse(kind, t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }));
    }
    return { kind: "saved" };
  },
);

export { changeGoalStatusAction, startGoalAction };

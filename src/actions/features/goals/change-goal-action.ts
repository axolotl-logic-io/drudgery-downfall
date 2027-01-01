"use server";

import { z } from "zod";
import { goalNameProblem } from "@/actions/features/goals/goal-name-problem.ts";
import { goalWhyProblem } from "@/actions/features/goals/goal-why-problem.ts";
import {
  type InvalidInput,
  type UserAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { MOTIVATION } from "@/domain/features/goals/goal-motivation.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import { GOAL_STATUS } from "@/domain/features/goals/goal-status.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { changeGoalDetails } from "@/server/features/goals/goal-writes.ts";

const CHANGE_FORM = z.object({
  goalId: GOAL_ID,
  name: GOAL_NAME,
  motivation: MOTIVATION,
  status: GOAL_STATUS.exclude(["active"]).optional(),
});
const WITH_STATUS = z.object({ status: z.string() });

function changeProblem(t: Translate, error: z.ZodError): InvalidInput {
  switch (error.issues[0]?.path[0]) {
    case "name":
      return goalNameProblem(t, error);
    case "motivation":
      return goalWhyProblem(t, error);
    default:
      return { text: t("goal.unavailable"), reason: "invalid-input" };
  }
}

const changeGoalAction: UserAction<FormData> = userFormAction(
  {
    name: (request: unknown): ActionName =>
      WITH_STATUS.safeParse(request).success ? "goal.change-status" : "goal.change",
    schema: CHANGE_FORM,
    failed: "goal.saveFailed",
    invalid: changeProblem,
  },
  async ({ t, user, refuse }, { goalId, ...details }) => {
    if ((await changeGoalDetails(user.id, goalId, details)).kind === "missing") {
      return refuse("missing", t("goal.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { changeGoalAction };

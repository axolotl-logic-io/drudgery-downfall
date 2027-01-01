import type { ZodError } from "zod";
import type { InvalidInput } from "@/actions/shared/user-action.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { Translate } from "@/i18n/translate.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

function reasonOf(problem: string): ActionReason {
  switch (problem) {
    case "tooLong":
      return "too-large";
    case "multiLine":
      return "invalid-text";
    default:
      return "needs-name";
  }
}

function goalNameProblem(t: Translate, error: ZodError): InvalidInput {
  const problem = error.issues[0]?.message ?? "missing";
  return {
    text: t("goalName.nameProblem", { problem, max: GOAL_NAME_MAX }),
    reason: reasonOf(problem),
    field: "name",
  };
}

export { goalNameProblem };

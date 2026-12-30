import type { ZodError } from "zod";
import type { InvalidInput } from "@/actions/shared/user-action.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { Translate } from "@/i18n/translate.ts";
import { GRIMOIRE_NAME_MAX } from "@/shared/constants/grimoires.ts";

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

function grimoireNameProblem(t: Translate, error: ZodError): InvalidInput {
  const problem = error.issues[0]?.message ?? "missing";
  return {
    text: t("grimoireName.nameProblem", { problem, max: GRIMOIRE_NAME_MAX }),
    reason: reasonOf(problem),
    field: "name",
  };
}

export { grimoireNameProblem };

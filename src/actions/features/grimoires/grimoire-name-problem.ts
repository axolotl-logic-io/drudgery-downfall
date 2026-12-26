import type { ZodError } from "zod";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { Translate } from "@/i18n/translate.ts";

interface GrimoireNameProblem {
  readonly text: string;
  readonly reason: ActionReason;
}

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

function grimoireNameProblem(
  t: Translate,
  error: ZodError,
): GrimoireNameProblem {
  const problem = error.issues[0]?.message ?? "missing";
  return {
    text: t("grimoireName.nameProblem", { problem, max: GRIMOIRE_NAME_MAX }),
    reason: reasonOf(problem),
  };
}

export { grimoireNameProblem };

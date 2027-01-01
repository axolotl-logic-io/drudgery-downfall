import type { ZodError } from "zod";
import type { InvalidInput } from "@/actions/shared/user-action.ts";
import type { Translate } from "@/i18n/translate.ts";
import { MOTIVATION_MAX } from "@/shared/constants/goals.ts";

function goalWhyProblem(t: Translate, error: ZodError): InvalidInput {
  if (error.issues[0]?.code === "too_small") {
    return { text: t("goalWhy.missing"), reason: "needs-why", field: "motivation" };
  }
  return {
    text: t("goalWhy.tooLong", { max: MOTIVATION_MAX }),
    reason: "too-large",
    field: "motivation",
  };
}

export { goalWhyProblem };

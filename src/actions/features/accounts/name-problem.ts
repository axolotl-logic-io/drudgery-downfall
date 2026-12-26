import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { Translate } from "@/i18n/translate.ts";

function nameProblem(t: Translate, check: UserNameCheck): string {
  if (check.kind === "refused") {
    return t(`account.nameProblems.${check.problem}`, { max: USER_NAME_MAX });
  }
  return t("account.nameRequired");
}

function nameRefusal(check: UserNameCheck): ActionReason {
  if (check.kind !== "refused") {
    return "needs-name";
  }
  return check.problem === "too-long" ? "too-large" : "invalid-text";
}

export { nameProblem, nameRefusal };

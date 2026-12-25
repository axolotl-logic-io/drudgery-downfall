import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";
import type { Translate } from "@/i18n/translate.ts";

function nameProblem(t: Translate, check: UserNameCheck): string {
  if (check.kind === "refused") {
    return t(`account.nameProblems.${check.problem}`, { max: USER_NAME_MAX });
  }
  return t("account.nameRequired");
}

export { nameProblem };

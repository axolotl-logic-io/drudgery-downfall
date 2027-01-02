"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { nameProblem, nameRefusal } from "@/actions/features/accounts/name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { localPath } from "@/server/features/accounts/local-path.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  GOALS_PATH,
  HOME_PATH,
  INVITATION_LINK_KIND,
  LINK_KIND_PARAMETER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
} from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

async function continueSignInAction(formData: FormData): Promise<ActionProblem> {
  const t = await getTranslations();
  const token = textField(formData, "token");
  const name = checkUserName(textField(formData, "name"));
  const timeZone = textField(formData, "timeZone");
  const destination = localPath(formData.get(SIGN_IN_DESTINATION_PARAMETER));
  return await refuseAppError(
    () =>
      recordAction("account.sign-in", async (record): Promise<ActionProblem> => {
        // Only the form for a new account asks for a name.
        if (formData.has("name")) {
          record.named("account.finish-signup");
        }
        const authentication = await authenticateEmailedLink(
          token,
          { name, timeZone },
          systemNow(),
        );
        if (authentication.kind === "needs-name") {
          record.named("account.finish-signup");
          record.refused(nameRefusal(name));
          return { kind: "problem", text: nameProblem(t, name), field: "name" };
        }
        if (authentication.kind !== "authenticated") {
          record.refused("expired-link");
          return redirect(
            formData.get(LINK_KIND_PARAMETER) === INVITATION_LINK_KIND
              ? `${SIGN_IN_LINK_PATH}?${LINK_KIND_PARAMETER}=${INVITATION_LINK_KIND}`
              : SIGN_IN_LINK_PATH,
          );
        }
        record.by(authentication.userId);
        record.at({ goalId: authentication.goalId });
        record.saved();
        if (authentication.goalId !== undefined) {
          return redirect(goalPath(authentication.goalId));
        }
        // A new account has no goals yet, so it starts where they are made.
        return redirect(destination ?? (formData.has("name") ? GOALS_PATH : HOME_PATH));
      }),
    (text) => ({ kind: "problem", text }),
    t("linkPage.continueFailed"),
  );
}

export { continueSignInAction };

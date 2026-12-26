"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  nameProblem,
  nameRefusal,
} from "@/actions/features/accounts/name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import {
  HOME_PATH,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
} from "@/constants/shared/routes.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { localPath } from "@/server/features/accounts/local-path.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { systemNow } from "@/util/shared/clock.ts";

type ContinueState = FormState<never, "invalid" | "error">;

async function continueSignInAction(
  formData: FormData,
): Promise<ContinueState> {
  const t = await getTranslations();
  const token = textField(formData, "token");
  const name = checkUserName(textField(formData, "name"));
  const timeZone = textField(formData, "timeZone");
  const destination = localPath(formData.get(SIGN_IN_DESTINATION_PARAMETER));
  return await refuseAppError(
    () =>
      recordAction(
        "account.sign-in",
        async (record): Promise<ContinueState> => {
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
            return {
              kind: "invalid",
              message: nameProblem(t, name),
            };
          }
          if (authentication.kind !== "authenticated") {
            record.refused("expired-link");
            return redirect(SIGN_IN_LINK_PATH);
          }
          record.by(authentication.userId);
          record.at({ grimoireId: authentication.grimoireId });
          record.saved();
          if (authentication.grimoireId !== undefined) {
            return redirect(grimoirePath(authentication.grimoireId));
          }
          return redirect(destination ?? HOME_PATH);
        },
      ),
    (message) => ({ kind: "error", message }),
    t("linkPage.continueFailed"),
  );
}

export { continueSignInAction };

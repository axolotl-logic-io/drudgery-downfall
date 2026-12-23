"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  HOME_PATH,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
} from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY, nameProblem } from "@/copy/features/accounts/account.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { localPath } from "@/server/features/accounts/local-path.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { systemNow } from "@/util/shared/clock.ts";

// A missing or non-text field reads as an empty one: a token that no link
// holds, or a name that sign-up refuses.
const TEXT_FIELD = z.string().catch("");

type ContinueState = FormState<never, "invalid" | "error">;

// Signs the browser in for 30 days as the user whose emailed link holds the
// form's token, using up a sign-in link, then opens where the link leads:
// - A grimoire invitation's acceptance link accepts that one invitation and
//   opens its grimoire.
// - A sign-in or sign-up link opens its local destination, if it has one, or
//   else Home. A sign-up link creates the account first.
// An invited account, which a grimoire invitation created, completes its
// sign-up with the name and time zone the form gives, whichever link it
// continues from.
// If the link has expired since its page opened, or no longer works, shows
// that page again, which says so.
async function continueSignInAction(
  formData: FormData,
): Promise<ContinueState> {
  const token = TEXT_FIELD.parse(formData.get("token"));
  const name = TEXT_FIELD.parse(formData.get("name"));
  const timeZone = TEXT_FIELD.parse(formData.get("timeZone"));
  const destination = localPath(formData.get(SIGN_IN_DESTINATION_PARAMETER));
  return await refuseAppError(
    async (): Promise<ContinueState> => {
      const authentication = await authenticateEmailedLink(
        token,
        { name, timeZone },
        systemNow(),
      );
      if (authentication.kind === "needs-name") {
        return {
          kind: "invalid",
          message:
            nameProblem(checkUserName(name)) ?? ACCOUNT_COPY.nameRequired,
        };
      }
      if (authentication.kind !== "authenticated") {
        return redirect(SIGN_IN_LINK_PATH);
      }
      if (authentication.grimoireId !== undefined) {
        return redirect(grimoirePath(authentication.grimoireId));
      }
      return redirect(destination ?? HOME_PATH);
    },
    (message) => ({ kind: "error", message }),
  );
}

export { continueSignInAction };

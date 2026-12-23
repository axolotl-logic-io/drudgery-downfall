"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  HOME_PATH,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
} from "@/constants/shared/routes.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { ContinueSignInState } from "@/domain/features/accounts/continue-sign-in-state.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { localPath } from "@/server/features/accounts/local-path.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { systemNow } from "@/util/shared/clock.ts";

// A missing or non-text token reads as an empty one, which no link holds.
const TOKEN_FIELD = z.string().catch("");

const NAME_INVALID: ContinueSignInState = {
  kind: "invalid",
  message: LINK_PAGE_COPY.nameInvalid,
};

// Signs the browser in for 30 days as the user whose emailed link holds the
// form's token, using up a sign-in link, then opens where the link leads:
// - A quest invitation's acceptance link accepts that one invitation and
//   opens its quest.
// - A sign-in link opens its local destination, if it has one, or else
//   Quests.
// - A sign-up link creates the account and opens Quests.
// An invited account, which a quest invitation created, completes its
// sign-up with the name and time zone the form gives, whichever link it
// continues from.
// If the link has expired since its page opened, or no longer works, shows
// that page again, which says so.
async function continueSignInAction(
  formData: FormData,
): Promise<ContinueSignInState> {
  const token = TOKEN_FIELD.parse(formData.get("token"));
  const name = TOKEN_FIELD.parse(formData.get("name"));
  const timeZone = TOKEN_FIELD.parse(formData.get("timeZone"));
  const destination = localPath(formData.get(SIGN_IN_DESTINATION_PARAMETER));
  const now = systemNow();
  const authentication = await authenticateEmailedLink(
    token,
    { name, timeZone },
    now,
  );
  if (authentication.kind === "needs-name") {
    return NAME_INVALID;
  }
  if (authentication.kind !== "authenticated") {
    return redirect(SIGN_IN_LINK_PATH);
  }
  if (authentication.questId !== undefined) {
    return redirect(grimoirePath(authentication.questId));
  }
  return redirect(destination ?? HOME_PATH);
}

export { continueSignInAction };

"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import { requestedDestination } from "@/server/features/accounts/local-path.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";

// Answers the same whether or not the address has an account.
async function requestSignInLinkAction(
  _state: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const t = await getTranslations();
  const typed = textField(formData, "email");
  const email = EMAIL_FIELD.safeParse(typed);
  if (!email.success) {
    return {
      kind: "invalid",
      field: "email",
      message: t("login.needsEmail"),
      email: typed,
    };
  }
  const requestHeaders = await headers();
  return await refuseAppError(
    async (): Promise<LinkRequestState> => {
      await requestSignInLink({
        email: email.data,
        requestHeaders,
        destination: requestedDestination(requestHeaders),
      });
      return {
        kind: "sent",
        message: t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
        email: email.data,
      };
    },
    (message) => ({ kind: "error", message, email: email.data }),
    t("login.sendFailed"),
  );
}

export { requestSignInLinkAction };

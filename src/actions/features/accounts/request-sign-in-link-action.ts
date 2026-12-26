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
import { recordAction } from "@/server/features/analytics/record-action.ts";

// Answers and records the same whether or not the address has an account.
async function requestSignInLinkAction(
  _state: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const t = await getTranslations();
  const typed = textField(formData, "email");
  const { data: email } = EMAIL_FIELD.safeParse(typed);
  return await refuseAppError(
    () =>
      recordAction(
        "account.request-sign-in-link",
        async (record): Promise<LinkRequestState> => {
          if (email === undefined) {
            record.refused("invalid-text");
            return {
              kind: "invalid",
              field: "email",
              message: t("login.needsEmail"),
              email: typed,
            };
          }
          const requestHeaders = await headers();
          const answer = await requestSignInLink({
            email,
            requestHeaders,
            destination: requestedDestination(requestHeaders),
          });
          if (answer === "limited") {
            record.refused("limited");
          } else {
            record.saved();
          }
          return {
            kind: "sent",
            message: t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
            email,
          };
        },
      ),
    (message) => ({ kind: "error", message, email: email ?? typed }),
    t("login.sendFailed"),
  );
}

export { requestSignInLinkAction };

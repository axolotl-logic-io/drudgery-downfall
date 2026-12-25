"use server";

import { headers } from "next/headers";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import { requestedDestination } from "@/server/features/accounts/local-path.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";

// Emails a sign-in link to the address, which signs up one with no account, if
// the request is within the rate limits. It answers "check your email" either
// way, so the answer reveals neither. Or says the address is not one, or why the
// request couldn't be taken. The destination the sign-in page's address
// carries is where the emailed link leads once continued; the sign-up page's
// carries none.
async function requestSignInLinkAction(
  _state: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  // Keep the address as typed so the form can show it again.
  const typed = textField(formData, "email");
  const email = EMAIL_FIELD.safeParse(typed);
  if (!email.success) {
    return {
      kind: "invalid",
      field: "email",
      message: LOGIN_COPY.needsEmail,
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
        message: LOGIN_COPY.checkEmail,
        email: email.data,
      };
    },
    (message) => ({ kind: "error", message, email: email.data }),
    LOGIN_COPY.sendFailed,
  );
}

export { requestSignInLinkAction };

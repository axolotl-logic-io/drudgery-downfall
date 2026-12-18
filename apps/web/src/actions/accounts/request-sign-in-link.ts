"use server";

import { headers } from "next/headers";
import { requestSignInLink } from "@/server/writes/accounts/sign-in-links.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import {
  localPath,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_PATH,
} from "@/shared/domain/routes.ts";
import type { LinkRequestState } from "@/shared/contracts/accounts/link-request-state.ts";
import { EMAIL_FIELD } from "@/shared/domain/accounts/email.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";

// Keep the address as typed so the form can show it again.
function typedEmail(formData: FormData): string {
  const email = formData.get("email");
  if (typeof email === "string") {
    return email;
  }
  return "";
}

// Read the submitted page address set by the request gate.
// The action can also run on Sign up, where the form has no destination.
function signInDestination(
  requestHeaders: Pick<Headers, "get">,
): string | undefined {
  const address = requestHeaders.get(PAGE_ADDRESS_HEADER);
  if (address === null) {
    return;
  }
  const url = URL.parse(address, "https://site.invalid");
  if (url?.pathname !== SIGN_IN_PATH) {
    return;
  }
  const [destination, duplicate] = url.searchParams.getAll(
    SIGN_IN_DESTINATION_PARAMETER,
  );
  if (duplicate !== undefined) {
    return;
  }
  return localPath(destination);
}

// Emails a sign-in link to the address's account, if it has one and is
// within the rate limits, and answers "check your email" either way, so the
// answer reveals neither. Or says the address is not one, or why the
// request couldn't be taken. A local path the sign-in address carries as its
// destination is where the emailed link leads once continued.
async function requestSignInLinkAction(
  _state: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const typed = typedEmail(formData);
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
  const destination = signInDestination(requestHeaders);
  try {
    await requestSignInLink({
      email: email.data,
      requestHeaders,
      destination,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return { kind: "error", message: error.message, email: email.data };
    }
    throw error;
  }
  return { kind: "sent", message: LOGIN_COPY.checkEmail, email: email.data };
}

export { requestSignInLinkAction };

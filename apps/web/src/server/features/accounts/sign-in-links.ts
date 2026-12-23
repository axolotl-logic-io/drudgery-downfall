// Requests for emailed sign-in links. A link signs in once, within 30 minutes
// of being sent, on any device (src/server/features/accounts/sessions.ts). The
// same request signs up an address with no account.

import { after } from "next/server";
import type { Clock } from "@/domain/shared/clock.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { countSignInLinkRequest } from "@/server/features/accounts/rate-limits.ts";
import { emailSignInLink } from "@/server/features/accounts/sessions.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/shared/email/email-failure.ts";
import { withholdEmail } from "@/server/shared/email/withheld-email.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { toAppError } from "@/server/shared/errors/to-app-error.ts";
import { systemNow } from "@/util/shared/clock.ts";

interface SignInLinkRequest {
  readonly email: string;
  readonly requestHeaders: Headers;
  // A local path (LOCAL_PATH) that continuing from the link opens instead
  // of the home page, such as the timer link that sent them to sign in.
  readonly destination?: string | undefined;
}

// What to log an unsent email as: the email's own problem, or, when saving
// the link failed before it, retryable if the database was unreachable.
// Logs the saving failure itself as an app error.
function unsentProblem(error: unknown): EmailProblem {
  if (error instanceof EmailError) {
    return error.problem;
  }
  if (
    toAppError(error, "save sign-in link").errorCase === "database-unreachable"
  ) {
    return "retryable";
  }
  return "our-bug";
}

// Public sign-in deliberately reports no delivery or account information.
async function emailLink(
  address: string,
  destination: string | undefined,
): Promise<void> {
  try {
    await emailSignInLink(address, destination);
  } catch (error) {
    logFailure("email-error", unsentProblem(error), "send sign-in link", error);
  }
}

// Takes a request for a sign-in link. The request counts against the rate
// limits now, so a storage failure throws its AppError for the form to
// show. After the response is sent, the link is made and emailed if the
// request is within the limits, or the email is withheld if not, so the
// response takes as long whether or not the address has an account, and
// reveals neither that nor the limits.
async function requestSignInLink(
  request: SignInLinkRequest,
  clock: Clock = systemNow,
): Promise<void> {
  const address = normalizeEmail(request.email);
  const answer = await countSignInLinkRequest(
    address,
    clientKeyFromHeaders(request.requestHeaders),
    clock(),
  );
  if (answer === "limited") {
    after(() => withholdEmail(address));
    return;
  }
  after(() => emailLink(address, request.destination));
}

export { requestSignInLink };

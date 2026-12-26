import { after } from "next/server";
import type { Clock } from "@/domain/shared/clock.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import {
  countSignInLinkRequest,
  type LimitAnswer,
} from "@/server/features/accounts/rate-limits.ts";
import { emailSignInLink } from "@/server/features/accounts/sessions.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/shared/email/email-failure.ts";
import { withholdEmail } from "@/server/shared/email/withheld-email.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { systemNow } from "@/util/shared/clock.ts";

interface SignInLinkRequest {
  readonly email: string;
  readonly requestHeaders: Headers;
  readonly destination?: string | undefined;
}

function unsentProblem(error: unknown): EmailProblem {
  if (error instanceof EmailError) {
    return error.problem;
  }
  if (databaseErrorCase(error) === "database-unreachable") {
    return "retryable";
  }
  return "our-bug";
}

async function emailLink(
  address: string,
  destination: string | undefined,
): Promise<void> {
  try {
    await recordAction("account.send-sign-in-email", async (record) => {
      await emailSignInLink(address, destination);
      record.saved();
    });
  } catch (error) {
    logFailure("email-error", unsentProblem(error), "emailSignInLink", error);
  }
}

// Emails after the response, so the time taken doesn't show whether the address
// has an account. The answer is only for the usage record: the person never sees
// that a request was limited.
async function requestSignInLink(
  request: SignInLinkRequest,
  clock: Clock = systemNow,
): Promise<LimitAnswer> {
  const address = normalizeEmail(request.email);
  const answer = await countSignInLinkRequest(
    address,
    clientKeyFromHeaders(request.requestHeaders),
    clock(),
  );
  if (answer === "limited") {
    after(() => withholdEmail(address));
  } else {
    after(() => emailLink(address, request.destination));
  }
  return answer;
}

export { requestSignInLink };

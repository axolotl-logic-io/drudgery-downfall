import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Clock } from "@/domain/shared/clock.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import { systemNow } from "@/util/shared/clock.ts";
import {
  emailsTo,
  type OutboxEmail,
} from "../../../../shared/outbox-files-test-kit.ts";
import { endRateLimitWindowsFor } from "../../../../shared/test-database/rate-limit-test-kit.ts";
import { afterTasksDone } from "./after-test-kit.ts";
import { testClientAddress } from "./client-address-test-kit.ts";
import { formOf } from "./form-test-kit.ts";
import { expectRedirect } from "./navigation-test-kit.ts";

const SIGN_IN_LINK = /https?:\/\/\S+\/login\/link\?token=[\w-]+/u;

// Observes the email caused by one request. Repeated requests can share a
// timestamp, so compare the message text, which contains the new link.
async function emailSentTo(
  address: string,
  send: () => Promise<unknown>,
): Promise<OutboxEmail> {
  const before = new Set((await emailsTo(address)).map(({ text }) => text));
  await send();
  await afterTasksDone();
  const added = (await emailsTo(address)).filter(
    ({ text }) => !before.has(text),
  );
  const [message] = added;
  if (message === undefined || added.length !== 1) {
    throw new Error(
      `Expected one new email to ${address}, found ${added.length}`,
    );
  }
  return message;
}

function emailLinkToken(message: OutboxEmail): string {
  const [url] = SIGN_IN_LINK.exec(message.text) ?? [];
  if (url === undefined) {
    throw new Error(`No sign-in link was emailed to ${message.to}`);
  }
  return new URL(url).searchParams.get("token") ?? "";
}

// Requests a sign-in link and reads its token from the delivered email.
async function emailedLoginToken(
  user: User,
  clock: Clock = systemNow,
): Promise<string> {
  const clientKey = testClientAddress();
  try {
    const message = await emailSentTo(user.email, () =>
      requestSignInLink(
        {
          email: user.email,
          requestHeaders: new Headers({
            "x-forwarded-for": clientKey,
          }),
        },
        clock,
      ),
    );
    return emailLinkToken(message);
  } finally {
    await endRateLimitWindowsFor({ clientKey });
  }
}

// The form of an emailed link's page, with a name when given.
function continueForm(token: string, name?: string): FormData {
  if (name === undefined) {
    return formOf({ token });
  }
  return formOf({ token, name });
}

// Continues signing in with the link's token, which lands on Grimoires.
async function continueSignIn(token: string): Promise<void> {
  await expectRedirect(
    () => continueSignInAction(continueForm(token, "Mabel")),
    HOME_PATH,
  );
}

export {
  continueForm,
  continueSignIn,
  emailedLoginToken,
  emailLinkToken,
  emailSentTo,
};

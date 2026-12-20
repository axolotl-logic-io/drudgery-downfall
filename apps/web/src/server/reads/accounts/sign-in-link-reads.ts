// What an emailed sign-in link would do, read without using it up.

import { and, eq, gt } from "drizzle-orm";
import {
  signInLinkAddress,
  signInLinkIdentifier,
} from "@/server/auth/better-auth.ts";
import { TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { verifications } from "@/server/infrastructure/db/tables/sessions.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { normalizeEmail } from "@/shared/domain/accounts/email.ts";

// An unused, unexpired sign-in link: whether continuing from it needs a
// name, as it does when its address has no account, which continuing
// creates, or an invited one, whose sign-up continuing completes.
interface SignInLink {
  readonly needsName: boolean;
}

// The sign-in link that holds token, or undefined if the token is not one
// the site sent, or its link has expired or been used. Opening a link reads
// it only, so a mail program that opens it to check it signs no one in.
// Reads nothing for a token of the wrong form.
async function readSignInLink(
  token: string,
  now: Date,
): Promise<SignInLink | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const identifier = await signInLinkIdentifier(token);
  const [link] = await withAppErrors("read sign-in link", () =>
    getDb()
      .select({ value: verifications.value })
      .from(verifications)
      .where(
        and(
          eq(verifications.identifier, identifier),
          gt(verifications.expiresAt, now),
        ),
      ),
  );
  const email = signInLinkAddress(link?.value ?? "");
  if (email === undefined) {
    return undefined;
  }
  const [account] = await withAppErrors("read sign-in link account", () =>
    getDb()
      .select({ accountState: users.accountState })
      .from(users)
      .where(eq(users.email, normalizeEmail(email))),
  );
  return { needsName: account?.accountState !== "signed_up" };
}

export type { SignInLink };
export { readSignInLink };

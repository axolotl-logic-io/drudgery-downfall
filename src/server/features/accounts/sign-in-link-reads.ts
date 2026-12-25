// What an emailed sign-in link would do, read without using it up.

import { and, eq, gt, type SQL } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import {
  LINK_EMAIL,
  signInLinkIdentifier,
} from "@/server/features/accounts/better-auth.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// An unused, unexpired sign-in link: whether continuing from it needs a
// name, as it does when its address has no account, which continuing
// creates, or an invited one, whose sign-up continuing completes.
interface SignInLink {
  readonly needsName: boolean;
}

// What signInLinkOf reads, from a link and its address's account.
const SIGN_IN_LINK_FIELDS = {
  email: LINK_EMAIL,
  accountState: users.accountState,
} as const;

function isUnexpiredLink(identifier: string, now: Date): SQL | undefined {
  return and(
    eq(verifications.identifier, identifier),
    gt(verifications.expiresAt, now),
  );
}

function signInLinkOf(
  link:
    | {
        readonly email: string | null;
        readonly accountState: User["accountState"] | null;
      }
    | undefined,
): SignInLink | undefined {
  if (link === undefined || link.email === null) {
    return undefined;
  }
  return { needsName: link.accountState !== "signed_up" };
}

// The sign-in link that holds token, or undefined if the token is not one
// the site sent, or its link has expired or been used. Opening a link reads
// it only, so a mail program that opens it to check it signs no one in.
// Reads nothing for a token of the wrong form. One query reads the link and its
// address's account, so how many a page sends doesn't tell whether the address
// has an account.
async function readSignInLink(
  token: string,
  now: Date,
): Promise<SignInLink | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const identifier = signInLinkIdentifier(token);
  const [link] = await withAppErrors("readLink", () =>
    getDb()
      .select(SIGN_IN_LINK_FIELDS)
      .from(verifications)
      .leftJoin(users, eq(users.email, LINK_EMAIL))
      .where(isUnexpiredLink(identifier, now)),
  );
  return signInLinkOf(link);
}

export type { SignInLink };
export { isUnexpiredLink, readSignInLink, SIGN_IN_LINK_FIELDS, signInLinkOf };

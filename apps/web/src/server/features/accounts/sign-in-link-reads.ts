// What an emailed sign-in link would do, read without using it up.

import { and, eq, gt, type SQL, sql } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import {
  signInLinkAddress,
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

// The address in a link's stored value, as an account's is stored
// (src/server/features/accounts/email.ts), or null for a value of another form.
const LINK_EMAIL: SQL = sql`case when ${verifications.value} is json object
  then lower(btrim(${verifications.value}::json ->> 'email')) end`;

// What signInLinkOf reads, from a link and its address's account.
const SIGN_IN_LINK_FIELDS = {
  value: verifications.value,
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
        readonly value: string | null;
        readonly accountState: User["accountState"] | null;
      }
    | undefined,
): SignInLink | undefined {
  if (signInLinkAddress(link?.value ?? "") === undefined) {
    return undefined;
  }
  return { needsName: link?.accountState !== "signed_up" };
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
  const identifier = await signInLinkIdentifier(token);
  const [link] = await withAppErrors("readSignInAccount", () =>
    getDb()
      .select(SIGN_IN_LINK_FIELDS)
      .from(verifications)
      .leftJoin(users, eq(users.email, LINK_EMAIL))
      .where(isUnexpiredLink(identifier, now)),
  );
  return signInLinkOf(link);
}

export type { SignInLink };
export {
  isUnexpiredLink,
  LINK_EMAIL,
  readSignInLink,
  SIGN_IN_LINK_FIELDS,
  signInLinkOf,
};

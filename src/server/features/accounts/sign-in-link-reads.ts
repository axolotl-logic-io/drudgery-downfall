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

interface SignInLink {
  readonly needsName: boolean;
}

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

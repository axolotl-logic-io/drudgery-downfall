// The user an emailed sign-in link signs in, read without changing anything.

import { and, eq, gt } from "drizzle-orm";
import { hashToken, TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import type { SessionUser } from "@/server/auth/session-token.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { signInLinks, users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseUserId } from "@/shared/domain/ids.ts";

// The user the token's link signs in, with whether continuing needs their
// name, as it does for an invited account, which continuing completes the
// sign-up of; or undefined if the token is not one the site made, or its
// link has expired or been deleted. Reads nothing for a token of the wrong
// form.
async function readSignInLinkUser(
  token: string,
  now: Date,
): Promise<(SessionUser & { readonly needsName: boolean }) | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const tokenHash = await hashToken(token);
  const [row] = await withAppErrors("read sign-in link user", () =>
    getDb()
      .select({
        id: users.id,
        sessionEpoch: users.sessionEpoch,
        accountState: users.accountState,
      })
      .from(signInLinks)
      .innerJoin(users, eq(users.id, signInLinks.userId))
      .where(
        and(
          eq(signInLinks.tokenHash, tokenHash),
          gt(signInLinks.expiresAt, now),
        ),
      ),
  );
  const id = parseUserId(row?.id ?? "");
  if (row === undefined || id === undefined) {
    return undefined;
  }
  return {
    id,
    sessionEpoch: row.sessionEpoch,
    needsName: row.accountState === "invited",
  };
}

export { readSignInLinkUser };

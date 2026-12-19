// The email a verification link is for, read without changing anything.

import { and, eq, gt } from "drizzle-orm";
import { hashToken, TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { signUpLinks } from "@/server/infrastructure/db/tables/sign-up-links.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// Opening a verification link is read-only, so mail scanners create nothing.
async function readSignUpEmail(
  token: string,
  now: Date,
): Promise<string | undefined> {
  if (!TOKEN_FORMAT.test(token)) {
    return undefined;
  }
  const tokenHash = await hashToken(token);
  const [row] = await withAppErrors("read sign-up link", () =>
    getDb()
      .select({ email: signUpLinks.email })
      .from(signUpLinks)
      .where(
        and(
          eq(signUpLinks.tokenHash, tokenHash),
          gt(signUpLinks.expiresAt, now),
        ),
      ),
  );
  return row?.email;
}

export { readSignUpEmail };

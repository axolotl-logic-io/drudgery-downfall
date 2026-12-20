// Moves the sign-in clocks forward for one test's rows, as if their time had
// passed: a link's 30 minutes. Each changes only the
// rows of the user or client it is given, so tests beside it see no change.
// The rate limits' windows end through endRateLimitWindowsFor in
// src/server/writes/accounts/rate-limits.ts, which these use too.

import { and, eq, like, sql } from "drizzle-orm";
import { SIGN_IN_LINK_PREFIX } from "@/server/auth/better-auth.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { verifications } from "@/server/infrastructure/db/tables/sessions.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import type { UserId } from "@/shared/domain/ids.ts";

import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";

// Every sign-in link of the user's expires, as 30 minutes after sending.
async function expireSignInLinksOf(userId: UserId): Promise<void> {
  const address = getDb()
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId));
  await getDb()
    .update(verifications)
    .set({ expiresAt: await testDatabaseTime(-1) })
    .where(
      and(
        like(verifications.identifier, `${SIGN_IN_LINK_PREFIX}%`),
        eq(sql`(${verifications.value})::jsonb ->> 'email'`, address),
      ),
    );
}

export { expireSignInLinksOf };

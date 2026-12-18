// Moves the sign-in clocks forward for one test's rows, as if their time had
// passed: a link's 30 minutes. Each changes only the
// rows of the user or client it is given, so tests beside it see no change.
// The rate limits' windows end through endRateLimitWindowsFor in
// src/server/writes/accounts/rate-limits.ts, which these use too.

import { eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { signInLinks } from "@/server/infrastructure/db/tables/users.ts";
import type { UserId } from "@/shared/domain/ids.ts";

import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";

// Every sign-in link of the user's expires, as 30 minutes after sending.
async function expireSignInLinksOf(userId: UserId): Promise<void> {
  await getDb()
    .update(signInLinks)
    .set({ expiresAt: await testDatabaseTime(-1) })
    .where(eq(signInLinks.userId, userId));
}

export { expireSignInLinksOf };

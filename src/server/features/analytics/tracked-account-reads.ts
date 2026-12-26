import { eq } from "drizzle-orm";
import type { UserId } from "#src/domain/shared/ids.ts";
import { normalizeEmail } from "#src/server/features/accounts/email.ts";
import { getDb } from "#src/server/shared/db/client.ts";
import { users } from "#src/server/shared/db/tables/users.ts";

async function accountIdOf(email: string): Promise<UserId | undefined> {
  const [account] = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizeEmail(email)));
  return account?.id;
}

export { accountIdOf };

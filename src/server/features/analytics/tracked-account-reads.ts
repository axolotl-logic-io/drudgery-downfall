import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

async function accountIdOf(email: string): Promise<UserId | undefined> {
  const [account] = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizeEmail(email)));
  return account?.id;
}

export { accountIdOf };

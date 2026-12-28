import { and, eq, ne } from "drizzle-orm";
import type { UserId } from "#src/domain/shared/ids.ts";
import { getDb } from "#src/server/shared/db/client.ts";
import { users } from "#src/server/shared/db/tables/users.ts";

async function setPrioritize(
  user: UserId,
  isPrioritizeOn: boolean,
): Promise<"changed" | "unchanged"> {
  const changed = await getDb()
    .update(users)
    .set({ isPrioritizeOn })
    .where(and(eq(users.id, user), ne(users.isPrioritizeOn, isPrioritizeOn)))
    .returning({ id: users.id });
  return changed.length > 0 ? "changed" : "unchanged";
}

export { setPrioritize };

// The user a session names, read by the user's id and the session's epoch.

import { and, eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { toUser } from "@/server/reads/accounts/user-rows.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// The user a session names, or undefined if there is no such user or the
// session's epoch is no longer theirs. One read by primary key.
async function readSessionUser(
  id: UserId,
  sessionEpoch: number,
): Promise<User | undefined> {
  const [row] = await withAppErrors("readSessionUser", () =>
    getDb()
      .select()
      .from(users)
      .where(and(eq(users.id, id), eq(users.sessionEpoch, sessionEpoch))),
  );
  return toUser(row);
}

export { readSessionUser };

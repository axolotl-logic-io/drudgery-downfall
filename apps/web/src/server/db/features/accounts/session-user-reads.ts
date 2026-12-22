// The user a session signs in, read by the user's id.

import { eq } from "drizzle-orm";
import type { User } from "@/domain/accounts/user.ts";
import type { UserId } from "@/domain/ids.ts";
import { toUser } from "@/server/db/features/accounts/user-rows.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

// The user with the id, or undefined if there is no such user. One read by
// primary key.
async function readSessionUser(id: UserId): Promise<User | undefined> {
  const [row] = await withAppErrors("readSessionUser", () =>
    getDb().select().from(users).where(eq(users.id, id)),
  );
  return toUser(row);
}

export { readSessionUser };

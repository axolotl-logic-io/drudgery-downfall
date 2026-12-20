// The user a session signs in, read by the user's id.

import { eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { toUser } from "@/server/reads/accounts/user-rows.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// The user with the id, or undefined if there is no such user. One read by
// primary key.
async function readSessionUser(id: UserId): Promise<User | undefined> {
  const [row] = await withAppErrors("readSessionUser", () =>
    getDb().select().from(users).where(eq(users.id, id)),
  );
  return toUser(row);
}

export { readSessionUser };

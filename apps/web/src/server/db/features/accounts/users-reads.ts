// The users the site knows, read by the address they signed up with.

import { eq } from "drizzle-orm";
import type { User } from "@/domain/accounts/user.ts";
import { toUser } from "@/server/db/features/accounts/user-rows.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { normalizeEmail } from "@/shared/text/accounts/email.ts";

// The account for the address, or undefined if it has none.
async function findUserByEmail(email: string): Promise<User | undefined> {
  // The operation's name has spaces, since Biome's noSecrets takes the
  // function's name in a string for a secret.
  const [row] = await withAppErrors("find user by email", () =>
    getDb()
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email))),
  );
  return toUser(row);
}

export { findUserByEmail };

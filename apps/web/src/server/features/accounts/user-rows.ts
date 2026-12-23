// The user a stored row holds. Reads, writes and Better Auth's sessions all
// build users from the users table this way.

import type { AccountState, User } from "@/domain/features/accounts/user.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import type { users } from "@/server/shared/db/tables/users.ts";

// The columns a user is made from.
type UserRow = Pick<
  typeof users.$inferSelect,
  "id" | "email" | "role" | "name" | "accountState" | "timeZone"
>;

function userRole(role: string): "user" | "admin" {
  if (role === "admin") {
    return "admin";
  }
  return "user";
}

function accountState(state: string): AccountState {
  if (state === "invited") {
    return "invited";
  }
  return "signed_up";
}

// The user that the row holds, or undefined if its id is not a UUID, which
// the uuid column never holds.
function toUser(row: UserRow | undefined): User | undefined {
  if (row === undefined) {
    return undefined;
  }
  const id = USER_ID.safeParse(row.id).data;
  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    email: row.email,
    role: userRole(row.role),
    name: row.name ?? undefined,
    accountState: accountState(row.accountState),
    timeZone: row.timeZone,
  };
}

export { toUser };

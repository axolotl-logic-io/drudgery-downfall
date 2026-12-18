// The user a stored row holds, as the stores read users. Reads and writes both
// build users from the users table this way.

import type { users } from "@/server/infrastructure/db/tables/users.ts";
import type { AccountState, User } from "@/shared/contracts/accounts/user.ts";
import { parseUserId } from "@/shared/domain/ids.ts";

type UserRow = typeof users.$inferSelect;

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
  const id = parseUserId(row.id);
  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    email: row.email,
    role: userRole(row.role),
    sessionEpoch: row.sessionEpoch,
    name: row.name ?? undefined,
    accountState: accountState(row.accountState),
    timeZone: row.timeZone,
  };
}

export { toUser };

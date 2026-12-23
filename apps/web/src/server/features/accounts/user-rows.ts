// The user a stored row holds. Reads, writes and Better Auth's sessions all
// build users from the users table this way.
import { z } from "zod";
import type { User } from "@/domain/features/accounts/user.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// Better Auth types a user's columns as plain strings, so this gives them
// their own types back.
const USER_ROW = z.object({
  id: USER_ID,
  email: z.string(),
  role: z.enum(users.role.enumValues),
  name: z
    .string()
    .nullish()
    .transform((name) => name ?? undefined),
  accountState: z.enum(users.accountState.enumValues),
  timeZone: z.string(),
});

function toUser(row: unknown): User | undefined {
  return USER_ROW.optional().parse(row);
}

export { toUser };

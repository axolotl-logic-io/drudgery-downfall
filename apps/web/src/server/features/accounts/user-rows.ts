// The signed-in user, as the site reads them from Better Auth's sessions.
import { z } from "zod";
import type { User } from "@/domain/features/accounts/user.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// Better Auth types a user's columns as plain strings, so this gives them
// their own types back, and leaves out the columns the site doesn't use.
const USER_ROW = z.object({
  id: USER_ID,
  // Normalized: trimmed and lower-cased.
  email: z.string(),
  role: z.enum(users.role.enumValues),
  // The name shown in Members, if the user has given one.
  name: z
    .string()
    .nullish()
    .transform((name) => name ?? undefined),
  // Whether the user has completed sign-up.
  accountState: z.enum(users.accountState.enumValues),
  // Their IANA time zone, where their grimoires' days start
  // (src/domain/features/accounts/time-zone.ts).
  timeZone: z.string(),
});

function toUser(row: unknown): User | undefined {
  return USER_ROW.optional().parse(row);
}

export { toUser, type USER_ROW };

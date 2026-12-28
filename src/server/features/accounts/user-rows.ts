import { z } from "zod";
import type { User } from "@/domain/features/accounts/user.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const USER_ROW = z.object({
  id: USER_ID,
  email: z.string(),
  name: z
    .string()
    .nullish()
    .transform((name) => name ?? undefined),
  accountState: z.enum(users.accountState.enumValues),
  timeZone: z.string(),
  isPrioritizeOn: z.boolean(),
});

function toUser(row: unknown): User | undefined {
  return USER_ROW.optional().parse(row);
}

export { toUser, type USER_ROW };

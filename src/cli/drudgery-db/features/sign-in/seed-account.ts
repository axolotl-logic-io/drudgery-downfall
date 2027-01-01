import { eq } from "drizzle-orm";
import { deleteTestUsers, findUserByEmail } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { fillSampleAccount } from "./sample/fill-sample-account.ts";

interface NewAccount {
  readonly email: string;
  readonly name: string;
}

async function insertAccount({ email, name }: NewAccount): Promise<User | undefined> {
  const inserted = await getDb()
    .insert(users)
    .values({ email, name, accountState: "signed_up" })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (inserted.length === 0) {
    return undefined;
  }
  return await findUserByEmail(email);
}

async function deleteAccount({ id }: User): Promise<void> {
  await getDb().delete(goals).where(eq(goals.userId, id));
  await getDb().delete(users).where(eq(users.id, id));
  await deleteTestUsers();
}

/**
 * Makes the account with sample data, or leaves an account that exists as it
 * is. A failure deletes the new account, so the next run can seed it.
 */
async function seedNewAccount(
  account: NewAccount,
  fill: (user: User) => Promise<void> = fillSampleAccount,
): Promise<"seeded" | "kept"> {
  const user = await insertAccount(account);
  if (user === undefined) {
    return "kept";
  }
  try {
    await fill(user);
  } catch (error) {
    await deleteAccount(user);
    throw error;
  }
  return "seeded";
}

export { seedNewAccount };

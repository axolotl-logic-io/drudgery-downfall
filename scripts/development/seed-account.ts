import { eq } from "drizzle-orm";
import {
  LARGE,
  seedSite,
} from "#tests/runners/playwright/global/seeded-site-test-kit.ts";
import {
  deleteTestUsers,
  findUserByEmail,
} from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface NewAccount {
  readonly email: string;
  readonly name: string;
}

async function fillAccount(account: User): Promise<void> {
  await seedSite(account, LARGE);
}

async function insertAccount({
  email,
  name,
}: NewAccount): Promise<User | undefined> {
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
  await getDb().delete(grimoires).where(eq(grimoires.userId, id));
  await getDb().delete(users).where(eq(users.id, id));
  await deleteTestUsers();
}

/**
 * Makes the account with sample data, or leaves an account that exists as it
 * is. A failure deletes the new account, so the next run can seed it.
 */
async function seedNewAccount(
  account: NewAccount,
  fill: (user: User) => Promise<void> = fillAccount,
): Promise<"seeded" | "kept"> {
  const user = await insertAccount(account);
  if (user === undefined) {
    return "kept";
  }
  try {
    await fill(user);
    // The sample data renames the account.
    await saveUserName(user.id, account.name);
  } catch (error) {
    await deleteAccount(user);
    throw error;
  }
  return "seeded";
}

export { seedNewAccount };

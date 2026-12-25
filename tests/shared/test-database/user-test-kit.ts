import { eq, inArray } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { toUser } from "@/server/features/accounts/user-rows.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { endRateLimitWindowsFor } from "./rate-limit-test-kit.ts";

const madeUsers: User[] = [];
const madeAddresses: string[] = [];

async function findUserByEmail(email: string): Promise<User | undefined> {
  const [row] = await getDb()
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)));
  return toUser(row);
}

async function createTestAccount(email: string): Promise<User> {
  await getDb()
    .insert(users)
    .values({ email: normalizeEmail(email) })
    .onConflictDoNothing();
  const user = await findUserByEmail(email);
  if (user === undefined) {
    throw new Error("The test account was not saved");
  }
  return user;
}

async function testUser(): Promise<User> {
  const user = await createTestAccount(
    `server-${crypto.randomUUID()}@example.test`,
  );
  madeUsers.push(user);
  return user;
}

function testAddress(): string {
  const address = `invited-${crypto.randomUUID()}@example.test`;
  madeAddresses.push(address);
  return address;
}

// One statement deletes them all, grimoires first. Separate deletes can
// deadlock with each other or with a write that is still running.
async function deleteTestUsers(): Promise<void> {
  const invited = await Promise.all(
    madeAddresses.splice(0).map((address) => findUserByEmail(address)),
  );
  for (const user of invited) {
    if (user !== undefined) {
      madeUsers.push(user);
    }
  }
  const made = madeUsers.splice(0);
  if (made.length === 0) {
    return;
  }
  const ids = made.map(({ id }) => id);
  await getDb().delete(grimoires).where(inArray(grimoires.userId, ids));
  await getDb().delete(users).where(inArray(users.id, ids));
  await Promise.all(
    made.map(({ email }) => endRateLimitWindowsFor({ address: email })),
  );
}

export { deleteTestUsers, findUserByEmail, testAddress, testUser };

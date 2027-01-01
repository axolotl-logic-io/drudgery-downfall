import { asc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

type AccountLock = "key share" | "no key update" | "update";

function unsavedFighters(people: SQL): SQL<UserId[]> {
  return sql<UserId[]>`array(
    select user_id::text from (
      select distinct on (user_id) user_id, result from fights
      where user_id in (${people})
      order by user_id, started_at desc
    ) as latest
    where result is null
  )`;
}

async function lockAccountForWrite(
  tx: Transaction,
  id: UserId,
  strength: AccountLock = "key share",
): Promise<readonly UserId[] | undefined> {
  const [row] = await tx
    .select({ fighters: unsavedFighters(sql`select ${id}::uuid`) })
    .from(users)
    .where(eq(users.id, id))
    .for(strength);
  return row?.fighters;
}

/** Locks the accounts in one order, so two people can change each other at once. */
async function lockAccounts(tx: Transaction, accounts: readonly UserId[]): Promise<void> {
  await tx
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.id, [...accounts]))
    .orderBy(asc(users.id))
    .for("no key update");
}

export type { AccountLock };
export { lockAccountForWrite, lockAccounts, unsavedFighters };

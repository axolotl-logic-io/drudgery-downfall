import { asc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

type AccountLock = "key share" | "no key update" | "update";

/**
 * Finds the people whose latest correspondence fight has no saved result. Only
 * their latest can lack one, because a new fight saves the one before.
 */
function unsavedFighters(people: SQL): SQL<UserId[]> {
  return sql<UserId[]>`array(
    select user_id::text from (
      select distinct on (stays.user_id) stays.user_id, stays.result
      from skirmish_fighters as stays
        join skirmishes on skirmishes.id = stays.skirmish_id
      where stays.user_id in (${people}) and skirmishes.work_minutes is null
      order by stays.user_id, stays.joined_at desc
    ) as latest
    where result is null
  )`;
}

/** Tells whether someone is in a fight, so a write can skip the fight when they aren't. */
function isInFight(user: UserId): SQL<boolean> {
  return sql<boolean>`exists(
    select from skirmish_fighters as stays
      join skirmishes on skirmishes.id = stays.skirmish_id
    where stays.user_id = ${user} and stays.left_at is null and skirmishes.ended_at is null
  )`;
}

/** Tells whether someone may be in a live fight. One that ended without a saved end counts too. */
function mayBeInLiveFight(user: UserId): SQL<boolean> {
  return sql<boolean>`exists(
    select from skirmish_fighters as stays
      join skirmishes on skirmishes.id = stays.skirmish_id
    where stays.user_id = ${user} and stays.left_at is null and skirmishes.ended_at is null
      and skirmishes.work_minutes is not null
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
export { isInFight, lockAccountForWrite, lockAccounts, mayBeInLiveFight, unsavedFighters };

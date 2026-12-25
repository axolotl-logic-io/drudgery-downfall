import { eq, type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// How strongly a write holds the account.
type AccountLock = "key share" | "no key update" | "update";

// Those of people, a query for user ids, whose fights may have ended without a
// saved result, for a lock to answer. Each save covers all of a person's ended
// fights, so the latest fight tells. A fight still running has no result
// either.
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

// Holds the account's row until tx finishes. Answers whether the user has a
// fight to save first (unsavedFighters), and "missing" when there is no such
// account, so the caller can skip its dependent write. A lock stronger
// than a key share makes the account's own changes, such as to its Zotero
// connection, wait for each other.
async function lockAccountForWrite(
  tx: Transaction,
  id: UserId,
  strength: AccountLock = "key share",
): Promise<readonly UserId[] | "missing"> {
  const [row] = await tx
    .select({ fighters: unsavedFighters(sql`select ${id}::uuid`) })
    .from(users)
    .where(eq(users.id, id))
    .for(strength);
  return row?.fighters ?? "missing";
}

export type { AccountLock };
export { lockAccountForWrite, unsavedFighters };

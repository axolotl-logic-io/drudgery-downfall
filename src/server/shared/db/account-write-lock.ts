import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// How strongly a write holds the account.
type AccountLock = "key share" | "no key update" | "update";

// Keeps an existing account from being deleted until tx finishes. Answers
// "missing" if the account is gone, so the caller can skip its dependent
// write. A stronger lock also makes the account's own changes, such as to
// its timer or pins, wait for each other.
async function lockAccountForWrite(
  tx: Transaction,
  id: UserId,
  strength: AccountLock = "key share",
): Promise<"locked" | "missing"> {
  const [row] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, id))
    .for(strength);
  if (row === undefined) {
    return "missing";
  }
  return "locked";
}

export type { AccountLock };
export { lockAccountForWrite };

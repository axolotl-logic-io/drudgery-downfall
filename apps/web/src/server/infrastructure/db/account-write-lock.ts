import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import type { Transaction } from "@/server/infrastructure/db/client.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";

// Keeps an existing account from being deleted until tx finishes. Answers
// "missing" if the account is gone, so the caller can skip its dependent
// write.
async function lockAccountForWrite(
  tx: Transaction,
  id: UserId,
): Promise<"locked" | "missing"> {
  const [row] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, id))
    .for("key share");
  if (row === undefined) {
    return "missing";
  }
  return "locked";
}

export { lockAccountForWrite };

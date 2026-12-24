// The transaction for a write of more than one statement: it commits when work
// resolves, rolls back when it throws, and turns any failure into a logged
// AppError under name. A write of one statement needs no transaction, and
// calls withAppErrors itself. So does a fight's change, which runs a
// transaction of its own that it can retry
// (src/server/features/fights/fight-writes.ts).

import type { UserId } from "@/domain/shared/ids.ts";
import {
  type AccountLock,
  lockAccountForWrite,
} from "@/server/shared/db/account-write-lock.ts";
import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

function writeTransaction<T>(
  name: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return withAppErrors(name, () => inTransaction(work));
}

// A write that locks the acting account before anything else, and is
// "missing" when the account is gone.
function accountWrite<T>(
  name: string,
  user: UserId,
  work: (tx: Transaction) => Promise<T>,
  strength?: AccountLock,
): Promise<T | "missing"> {
  return writeTransaction(name, async (tx) => {
    if ((await lockAccountForWrite(tx, user, strength)) === "missing") {
      return "missing";
    }
    return await work(tx);
  });
}

export { accountWrite, writeTransaction };

// The transaction every write runs in: it commits when work resolves, rolls
// back when it throws, and turns any failure into a logged AppError under
// name.

import type { UserId } from "@/domain/shared/ids.ts";
import {
  type AccountLock,
  lockAccountForWrite,
} from "@/server/db/shared/account-write-lock.ts";
import { inTransaction, type Transaction } from "@/server/db/shared/client.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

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

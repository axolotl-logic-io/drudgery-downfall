// The transaction for a write of more than one statement: it commits when work
// resolves, rolls back when it throws, and turns any failure into a logged
// AppError under name. When it conflicts with another transaction, it runs work
// once more, so work changes nothing outside tx. A write of one statement needs
// no transaction, and calls withAppErrors itself. So does a fight's change,
// which runs a serializable transaction that it can retry more often
// (src/server/features/fights/fight-writes.ts).

import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { isTransactionConflict } from "@/server/shared/errors/database-errors.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

function writeTransaction<T>(
  name: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return withAppErrors(name, async () => {
    try {
      return await inTransaction(work);
    } catch (error) {
      if (isTransactionConflict(error)) {
        return await inTransaction(work);
      }
      throw error;
    }
  });
}

export { writeTransaction };

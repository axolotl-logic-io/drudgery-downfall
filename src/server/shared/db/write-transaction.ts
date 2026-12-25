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

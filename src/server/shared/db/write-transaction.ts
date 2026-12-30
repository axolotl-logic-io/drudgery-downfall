import type { PgTransactionConfig } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { isTransactionConflict } from "@/server/shared/errors/database-errors.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface WriteOptions extends Pick<PgTransactionConfig, "isolationLevel"> {
  readonly retries?: number;
  readonly canRetry?: (error: unknown) => boolean;
}

function writeTransaction<T>(
  name: string,
  work: (tx: Transaction) => Promise<T>,
  account?: UserId,
  { retries = 1, canRetry = isTransactionConflict, ...config }: WriteOptions = {},
): Promise<T> {
  async function attempt(retriesLeft: number): Promise<T> {
    try {
      return await inTransaction(work, config);
    } catch (error) {
      if (retriesLeft > 0 && canRetry(error)) {
        return await attempt(retriesLeft - 1);
      }
      throw error;
    }
  }
  return withAppErrors(name, () => attempt(retries), account);
}

export type { WriteOptions };
export { writeTransaction };

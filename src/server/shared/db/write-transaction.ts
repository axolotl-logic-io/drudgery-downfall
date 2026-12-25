// The transaction for a write of more than one statement: it commits when work
// resolves, rolls back when it throws, and turns any failure into a logged
// AppError under name. A write of one statement needs no transaction, and
// calls withAppErrors itself. So does a fight's change, which runs a
// transaction of its own that it can retry
// (src/server/features/fights/fight-writes.ts).

import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

function writeTransaction<T>(
  name: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return withAppErrors(name, () => inTransaction(work));
}

export { writeTransaction };

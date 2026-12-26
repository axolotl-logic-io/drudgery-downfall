import { inWriteSlot } from "@/server/shared/analytics/write-slots.ts";
import { inTransaction, type Transaction } from "@/server/shared/db/client.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

const TRACKING_LIMIT_MS = 3000;

function refuseAfterLimit(): {
  readonly refused: Promise<never>;
  readonly stop: () => void;
} {
  const { promise, reject } = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    reject(new Error("The tracking write took too long"));
  }, TRACKING_LIMIT_MS);
  return {
    refused: promise,
    stop: (): void => {
      clearTimeout(timer);
    },
  };
}

// A failed tracking write never affects what someone did, and is never saved
// as an error, because saving it could fail the same way.
async function writeInTime(
  operation: string,
  write: () => Promise<void>,
): Promise<void> {
  const { refused, stop } = refuseAfterLimit();
  try {
    await Promise.race([write(), refused]);
  } catch (error) {
    printFailure("tracking-error", "unsaved", operation, error);
  } finally {
    stop();
  }
}

function transact(work: (tx: Transaction) => Promise<void>): Promise<void> {
  return inTransaction(work, { limitMs: TRACKING_LIMIT_MS });
}

/** Each kind of usage row and total goes through this. */
function usageWrite(
  operation: string,
  work: (tx: Transaction) => Promise<void>,
): Promise<void> {
  return writeInTime(operation, () =>
    inWriteSlot(() => transact(work), TRACKING_LIMIT_MS),
  );
}

// saveError already runs one save at a time, so slow usage writes don't hold
// it up.
function errorWrite(
  operation: string,
  work: (tx: Transaction) => Promise<void>,
): Promise<void> {
  return writeInTime(operation, () => transact(work));
}

export { errorWrite, usageWrite };

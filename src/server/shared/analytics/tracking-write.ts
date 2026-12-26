import { sql } from "drizzle-orm";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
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
async function trackingWrite(
  operation: string,
  work: (tx: Transaction) => Promise<void>,
): Promise<void> {
  const { refused, stop } = refuseAfterLimit();
  try {
    await Promise.race([
      getDb().transaction(async (tx) => {
        await tx.execute(
          sql.raw(`set local statement_timeout = ${TRACKING_LIMIT_MS}`),
        );
        await work(tx);
      }),
      refused,
    ]);
  } catch (error) {
    printFailure("tracking-error", "unsaved", operation, error);
  } finally {
    stop();
  }
}

export { trackingWrite };

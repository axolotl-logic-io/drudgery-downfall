import { deleteOldRows } from "@/server/features/analytics/usage-cleanup-writes.ts";
import { didTakeTotalsLock } from "@/server/features/analytics/usage-totals-lock.ts";
import { countMissingTotals } from "@/server/features/analytics/usage-totals-writes.ts";
import { inTransaction } from "@/server/shared/db/client.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/util/shared/app-error.ts";

// The last batch can take 20 more seconds, and Vercel stops the run after 60.
// The next run deletes what is left.
const LAST_BATCH_STARTS_MS = 30_000;

type StepResult = "busy" | "finished" | "more-left";

function countTotals(now: Date): Promise<StepResult> {
  return inTransaction(async (tx) => {
    if (!(await didTakeTotalsLock(tx))) {
      return "busy";
    }
    await countMissingTotals(tx, now);
    return "finished";
  });
}

function deleteBatch(now: Date): Promise<StepResult> {
  return inTransaction(async (tx) =>
    (await didTakeTotalsLock(tx)) ? await deleteOldRows(tx, now) : "busy",
  );
}

async function deleteBatches(now: Date, startedAt: number): Promise<void> {
  const result = await deleteBatch(now);
  if (
    result === "more-left" &&
    performance.now() - startedAt < LAST_BATCH_STARTS_MS
  ) {
    await deleteBatches(now, startedAt);
  }
}

// Nothing is deleted when counting fails, or while another run is counting.
// Errors are already logged when this answers "failed".
async function keepUsageTotals(now: Date): Promise<"done" | "failed"> {
  const startedAt = performance.now();
  try {
    await withAppErrors("keepUsageTotals", async () => {
      if ((await countTotals(now)) !== "busy") {
        await deleteBatches(now, startedAt);
      }
    });
    return "done";
  } catch (error) {
    if (error instanceof AppError) {
      return "failed";
    }
    throw error;
  }
}

export { keepUsageTotals };

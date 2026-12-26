import type { UserId } from "@/domain/shared/ids.ts";
import { serverErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import { saveError } from "@/server/shared/analytics/save-error.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { markSaved, wasSaved } from "@/server/shared/analytics/saved-errors.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import {
  type FailureLabel,
  printFailure,
} from "@/server/shared/errors/print-failure.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

interface FailedOperation {
  readonly operation: string;
  readonly account?: UserId | undefined;
}

// A save during an outage would fail too, and could use up a connection. The
// console has the only record of an outage.
function isDatabaseOutage(error: unknown): boolean {
  return (
    databaseErrorCase(error) === "database-unreachable" ||
    (error instanceof Error &&
      databaseErrorCase(error.cause) === "database-unreachable")
  );
}

// The console line leaves out the account, because Vercel's logs can't be
// deleted for one person.
function logFailure(
  label: Exclude<FailureLabel, "tracking-error">,
  kind: string,
  failed: string | FailedOperation,
  error: unknown,
): void {
  const { operation, account }: FailedOperation =
    typeof failed === "string" ? { operation: failed } : failed;
  printFailure(label, kind, operation, error);
  if (wasSaved(error)) {
    return;
  }
  markSaved(error);
  if (label === "app-error" && isDatabaseOutage(error)) {
    return;
  }
  // Next doesn't let every render read the clock, but the save can.
  const loggedAt = performance.now();
  saveLater(async () => {
    const at = new Date(systemNowMs() - (performance.now() - loggedAt));
    const facts = serverErrorFacts(error);
    await saveError({
      source: "server",
      at,
      operation,
      account,
      facts: { ...facts, details: { label, kind, ...facts.details } },
    });
  });
}

export { logFailure };

// Turn a storage or application failure into a logged, user-facing error.

import { unstable_rethrow } from "next/navigation";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { AppError } from "@/util/shared/app-error.ts";

// Errors already logged, so that each is logged once even if more than one caller handles it.
const loggedErrors = new WeakSet<object>();

// Logs error unless it was logged before. Values that aren't objects can't
// be remembered, so they are logged every time.
function logOnce(
  errorCase: AppErrorCase,
  operation: string,
  error: unknown,
): void {
  if (typeof error === "object" && error !== null) {
    if (loggedErrors.has(error)) {
      return;
    }
    loggedErrors.add(error);
  }
  logFailure("app-error", errorCase, operation, error);
}

// The error factory. It turns any thrown value into an AppError and logs the
// original with its case, once per original. An AppError passes through
// unlogged, since it was logged where it was made. Next prints an uncaught
// AppError with its causes, so it doesn't keep a database error, which holds
// the query's parameters.
function toAppError(error: unknown, operation: string): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const databaseCase = databaseErrorCase(error);
  logOnce(databaseCase ?? "unknown", operation, error);
  if (databaseCase !== undefined) {
    return new AppError(databaseCase);
  }
  return new AppError("unknown", { cause: error });
}

// Runs a call, most often to the database, so that any failure becomes a logged
// AppError.
async function withAppErrors<T>(
  operation: string,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    // Next uses errors for control flow, such as rejecting fetch() when a
    // prerender finishes. They, and errors they caused, must reach Next.
    unstable_rethrow(error);
    throw toAppError(error, operation);
  }
}

export { toAppError, withAppErrors };

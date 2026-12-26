import { unstable_rethrow } from "next/navigation";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { AppError } from "@/util/shared/app-error.ts";

const loggedErrors = new WeakSet<object>();

function logOnce(
  errorCase: AppErrorCase,
  operation: string,
  error: unknown,
  account: UserId | undefined,
): void {
  if (typeof error === "object" && error !== null) {
    if (loggedErrors.has(error)) {
      return;
    }
    loggedErrors.add(error);
  }
  logFailure("app-error", errorCase, { operation, account }, error);
}

// Next prints an uncaught AppError with its causes. A database error holds the
// query's parameters.
function toAppError(
  error: unknown,
  operation: string,
  account?: UserId,
): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const databaseCase = databaseErrorCase(error);
  logOnce(databaseCase ?? "unknown", operation, error, account);
  if (databaseCase !== undefined) {
    return new AppError(databaseCase);
  }
  return new AppError("unknown", { cause: error });
}

// A saved error needs the account, and a cached read can't look up the session.
async function withAppErrors<T>(
  operation: string,
  call: () => Promise<T>,
  account?: UserId,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    // Next throws errors for control flow.
    unstable_rethrow(error);
    throw toAppError(error, operation, account);
  }
}

export { toAppError, withAppErrors };

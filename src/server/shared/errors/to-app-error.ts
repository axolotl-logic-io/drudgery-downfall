import { unstable_rethrow } from "next/navigation";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { AppError } from "@/util/shared/app-error.ts";

const loggedErrors = new WeakSet<object>();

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

// Next prints an uncaught AppError with its causes, so give it no database
// error, which holds the query's parameters.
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

async function withAppErrors<T>(
  operation: string,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    // Next throws errors for control flow, and they must reach it.
    unstable_rethrow(error);
    throw toAppError(error, operation);
  }
}

export { toAppError, withAppErrors };

import type { AppErrorCase } from "@/domain/shared/app-error.ts";
import { APP_ERROR_CASES } from "@/shared/constants/app-error.ts";

function namedAppErrorCase(text: unknown): AppErrorCase | undefined {
  return APP_ERROR_CASES.find((errorCase) => errorCase === text);
}

function readAppErrorCase(text: string | undefined): AppErrorCase {
  return namedAppErrorCase(text) ?? "unknown";
}

function digestOf(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
  ) {
    return error.digest;
  }
  return undefined;
}

// An AppError that leaves a cached read becomes a plain error, but it keeps its
// digest, which is its case.
function appErrorCaseOf(error: unknown): AppErrorCase | undefined {
  return namedAppErrorCase(digestOf(error));
}

const CASE_NAME_FORM = /^[a-z]+(?:-[a-z]+)*$/u;

function isUnrecognisedCaseName(text: string | undefined): boolean {
  const firstLine = text?.split("\n", 1)[0] ?? "";
  return (
    CASE_NAME_FORM.test(firstLine) &&
    firstLine !== "unknown" &&
    readAppErrorCase(firstLine) === "unknown"
  );
}

// A production build hides a server error's message but keeps the digest it
// already has, so error.tsx reads the case from there.
class AppError extends Error {
  readonly errorCase: AppErrorCase;
  readonly digest: AppErrorCase;

  constructor(errorCase: AppErrorCase, options?: { readonly cause: unknown }) {
    super(errorCase, options);
    this.name = "AppError";
    this.errorCase = errorCase;
    this.digest = errorCase;
  }
}

/**
 * Does the work, or gives the fallback if it fails with an AppError. Whatever
 * made the AppError has already logged the failure.
 */
async function orOnAppError<Result, const Fallback>(
  work: () => Promise<Result>,
  fallback: Fallback,
): Promise<Result | Fallback> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) {
      return fallback;
    }
    throw error;
  }
}

export {
  AppError,
  appErrorCaseOf,
  digestOf,
  isUnrecognisedCaseName,
  namedAppErrorCase,
  orOnAppError,
  readAppErrorCase,
};

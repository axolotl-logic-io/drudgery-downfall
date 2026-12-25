import { APP_ERROR_CASES } from "@/constants/shared/app-error.ts";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

function namedAppErrorCase(text: unknown): AppErrorCase | undefined {
  return APP_ERROR_CASES.find((errorCase) => errorCase === text);
}

function readAppErrorCase(text: string | undefined): AppErrorCase {
  return namedAppErrorCase(text) ?? "unknown";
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

export {
  AppError,
  isUnrecognisedCaseName,
  namedAppErrorCase,
  readAppErrorCase,
};

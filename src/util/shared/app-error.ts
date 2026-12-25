import { APP_ERROR_CASES } from "@/constants/shared/app-error.ts";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

type WordedCase = Exclude<AppErrorCase, "database-query-failed">;

const USER_MESSAGES: Readonly<Record<WordedCase, string>> = {
  "database-unreachable":
    "The database can’t be reached right now. Try again in a few minutes.",
  "not-found":
    "That grimoire can’t be found. The link may be wrong, or the grimoire isn’t open to you.",
  unknown: "Something went wrong. Try again.",
};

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

function userMessage(errorCase: WordedCase): string {
  return USER_MESSAGES[errorCase];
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
  userMessage,
};

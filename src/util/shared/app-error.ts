import { APP_ERROR_CASES } from "@/constants/shared/app-error.ts";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

// Static text shown to the user, never the upstream message.
const USER_MESSAGES: Readonly<Record<AppErrorCase, string>> = {
  "database-unreachable":
    "The database can’t be reached right now. Try again in a few minutes.",
  "database-query-failed": "Your changes couldn’t be saved. Try again.",
  "not-found":
    "That grimoire can’t be found. The link may be wrong, or the grimoire isn’t open to you.",
  unknown: "Something went wrong. Try again.",
};

// The case that text from the server, such as an error's digest, names. Any
// other text, such as a raw upstream message or a digest Next made, names none.
function namedAppErrorCase(text: unknown): AppErrorCase | undefined {
  return APP_ERROR_CASES.find((errorCase) => errorCase === text);
}

// The same, with the unknown case for text that names none.
function readAppErrorCase(text: string | undefined): AppErrorCase {
  return namedAppErrorCase(text) ?? "unknown";
}

// A case name in form: lowercase words joined by hyphens.
const CASE_NAME_FORM = /^[a-z]+(?:-[a-z]+)*$/u;

// Whether the first line of text from the server is in a case name's form
// but names no case this build knows, as when a newer build sent it during a
// deploy. Any other text, "unknown" included, is not.
function isUnrecognisedCaseName(text: string | undefined): boolean {
  const firstLine = text?.split("\n", 1)[0] ?? "";
  return (
    CASE_NAME_FORM.test(firstLine) &&
    firstLine !== "unknown" &&
    readAppErrorCase(firstLine) === "unknown"
  );
}

// The message to show the user for a case.
function userMessage(errorCase: AppErrorCase): string {
  return USER_MESSAGES[errorCase];
}

// A failure with its case. The message is the case's static text, and the
// cause is the original error, unless a server log could show too much of it
// (src/server/shared/errors/to-app-error.ts). `digest` holds the case name and nothing
// else: a production build hides a server error's message from error.tsx
// but passes on a digest the error already has, so the boundary can show the
// case's message. Next 16 keeps an existing digest as an implementation
// detail, not a documented promise; the Playwright tests, which run the
// production build, check it.
class AppError extends Error {
  readonly errorCase: AppErrorCase;
  readonly digest: AppErrorCase;

  constructor(errorCase: AppErrorCase, options?: { readonly cause: unknown }) {
    super(USER_MESSAGES[errorCase], options);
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

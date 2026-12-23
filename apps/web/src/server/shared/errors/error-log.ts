// The app's log, which Vercel collects from the console: one line per
// failure on the error stream. The only module that writes to the console.

import { DrizzleQueryError } from "drizzle-orm";
import { postgresDetails } from "./database-errors.ts";

const MAX_DESCRIBED_DEPTH = 4;

// The fields worth logging from an error and its causes: its name and
// message, its own `code`, such as Node's "UND_ERR_SOCKET", PostgreSQL's
// fields, and its cause.
function describeError(
  error: unknown,
  depth: number,
): Readonly<Record<string, unknown>> {
  if (!(error instanceof Error)) {
    return { value: String(error) };
  }
  // Leaves out the message, which lists the query's parameters.
  if (error instanceof DrizzleQueryError) {
    return {
      name: "DrizzleQueryError",
      query: error.query,
      cause: describeError(error.cause, depth + 1),
    };
  }
  const { name, message, cause } = error;
  if (depth > MAX_DESCRIBED_DEPTH) {
    return { name, message };
  }
  return {
    name,
    message,
    ...("code" in error && { code: error.code }),
    ...postgresDetails(error),
    ...(cause !== undefined && { cause: describeError(cause, depth + 1) }),
  };
}

// Logs `error` as `[<label>] <kind> in <operation>` followed by its details as
// JSON, without prompts, query parameters or secrets. Email and Zotero
// callers pass errors that hold no address, link, API key or token (EmailError,
// AppError, src/server/features/zotero/api/zotero-request.ts). A user is never
// told of an unsent email, so its line is the only sign of it.
function logFailure(
  label: "app-error" | "email-error" | "zotero-error",
  kind: string,
  operation: string,
  error: unknown,
): void {
  console.error(
    `[${label}] ${kind} in ${operation}`,
    JSON.stringify(describeError(error, 0)),
  );
}

export { logFailure };

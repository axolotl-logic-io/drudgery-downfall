import { DrizzleQueryError } from "drizzle-orm";
import { postgresDetails } from "./database-errors.ts";

const MAX_DESCRIBED_DEPTH = 4;

function describeError(
  error: unknown,
  depth: number,
): Readonly<Record<string, unknown>> {
  if (!(error instanceof Error)) {
    return { value: String(error) };
  }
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

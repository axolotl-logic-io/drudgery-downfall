import { ERROR_NAME_MAX } from "@/constants/features/analytics/analytics.ts";
import { postgresError } from "@/server/shared/errors/database-errors.ts";
import { cleanStack } from "@/util/features/analytics/clean-stack.ts";
import { cleanText } from "@/util/features/analytics/clean-text.ts";

const CAUSES_MAX = 4;
const QUERY_MAX = 4000;
const MESSAGE_READ_MAX = 1000;
const LAST_WORD = /(?<!\S)\S*$/u;
const CODE = /^[\w-]{1,50}$/u;
const FAILED_QUERY = "Failed query";

interface DescribedError {
  readonly name: string;
  readonly message: string;
  readonly code?: string | undefined;
  readonly query?: string | undefined;
  readonly table?: string | undefined;
  readonly constraint?: string | undefined;
}

/** What is safe to save about an error. Only this file makes one. */
interface ErrorFacts {
  readonly name: string;
  readonly message: string;
  readonly code?: string | undefined;
  readonly stack?: string | undefined;
  readonly details?: Readonly<Record<string, unknown>> | undefined;
}

// Postgres refuses these characters, so one of them would lose the whole save.
function storable(text: string): string {
  return text.replaceAll("\0", "").toWellFormed();
}

// Drizzle puts the query and its parameters in its message.
function withoutQuery(message: string): string {
  const start = message.indexOf(`${FAILED_QUERY}:`);
  return start === -1 ? message : message.slice(0, start) + FAILED_QUERY;
}

// Cleaning a long text can hold up the server for seconds. The cut leaves out a
// last word that it would split, because half a secret may not look like one.
function shortened(message: string): string {
  if (message.length <= MESSAGE_READ_MAX) {
    return message;
  }
  const start = message.slice(0, MESSAGE_READ_MAX);
  return start.slice(0, start.search(LAST_WORD));
}

function safeMessage(message: string): string {
  return storable(cleanText(shortened(withoutQuery(storable(message)))));
}

function safeName(name: string): string {
  return storable(cleanText(storable(name), ERROR_NAME_MAX));
}

function safeStack(
  stack: string | undefined,
  message: string,
): string | undefined {
  const frames = storable(cleanStack(storable(stack ?? ""), storable(message)));
  return frames === "" ? undefined : frames;
}

function codeOf(error: Error): string | undefined {
  if ("code" in error && typeof error.code === "string") {
    return CODE.exec(error.code)?.[0];
  }
  return undefined;
}

// Next bundles instrumentation.ts apart from the site, so instanceof can miss
// Drizzle's class.
function failedQueryOf(error: Error): string | undefined {
  if (
    "query" in error &&
    typeof error.query === "string" &&
    "params" in error &&
    Array.isArray(error.params)
  ) {
    return storable(error.query.slice(0, QUERY_MAX));
  }
  return undefined;
}

function describeOne(error: Error): DescribedError {
  const answer = postgresError(error);
  return {
    name: answer === undefined ? safeName(error.name) : "PostgresError",
    message: safeMessage(error.message),
    code: codeOf(error),
    table: answer?.table,
    constraint: answer?.constraint,
  };
}

function describeError(error: Error): DescribedError {
  const query = failedQueryOf(error);
  if (query === undefined) {
    return describeOne(error);
  }
  const cause: DescribedError | undefined =
    error.cause instanceof Error ? describeOne(error.cause) : undefined;
  return {
    message: FAILED_QUERY,
    ...cause,
    name: "DrizzleQueryError",
    query,
  };
}

function causesOf(error: Error, depth: number = CAUSES_MAX): DescribedError[] {
  const { cause } = error;
  if (!(cause instanceof Error) || depth === 0) {
    return [];
  }
  return [describeError(cause), ...causesOf(cause, depth - 1)];
}

// Anything can be thrown, and text that isn't an error's could be anyone's.
const NOT_AN_ERROR: ErrorFacts = {
  name: "NotAnError",
  message: "The code threw something that isn't an error",
};

function serverErrorFacts(error: unknown): ErrorFacts {
  if (!(error instanceof Error)) {
    return NOT_AN_ERROR;
  }
  const { name, message, code, ...database } = describeError(error);
  const causes = causesOf(error);
  return {
    name,
    message,
    code,
    stack: safeStack(error.stack, error.message),
    details: { code, ...database, ...(causes.length > 0 && { causes }) },
  };
}

function browserErrorFacts(error: {
  readonly name: string;
  readonly message: string;
  readonly stack?: string | undefined;
}): ErrorFacts {
  return {
    name: safeName(error.name),
    message: safeMessage(error.message),
    stack: safeStack(error.stack, error.message),
  };
}

export type { ErrorFacts };
export { browserErrorFacts, serverErrorFacts };

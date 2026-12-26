import { postgresError } from "@/server/shared/errors/database-errors.ts";
import { ERROR_NAME_MAX } from "@/shared/constants/analytics.ts";
import { cleanStack } from "@/shared/features/analytics/clean-stack.ts";
import {
  cleanText,
  shortened,
} from "@/shared/features/analytics/clean-text.ts";

const CAUSES_MAX = 4;
const QUERY_MAX = 4000;
const MESSAGE_READ_MAX = 1000;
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

// An error's fields can be anything, whatever their types say.
function textOf(value: unknown): string {
  return typeof value === "string" ? storable(value) : "";
}

function safeMessage(message: unknown): string {
  const text = withoutQuery(textOf(message));
  return storable(cleanText(shortened(text, MESSAGE_READ_MAX)));
}

function safeName(name: unknown): string {
  return storable(cleanText(textOf(name), ERROR_NAME_MAX));
}

function safeStack(stack: unknown, message: unknown): string | undefined {
  const frames = storable(cleanStack(textOf(stack), textOf(message)));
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

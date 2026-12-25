// Never log PostgreSQL's detail, which can hold a row's values.

import { DrizzleQueryError } from "drizzle-orm";
import { z } from "zod";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

type DatabaseErrorCase = Extract<
  AppErrorCase,
  "database-unreachable" | "database-query-failed"
>;

const POSTGRES_FIELD = z.string().optional().catch(undefined);

const POSTGRES_ERROR = z.object({
  name: z.literal("error"),
  message: z.string(),
  code: POSTGRES_FIELD,
  severity: POSTGRES_FIELD,
  hint: POSTGRES_FIELD,
  table: POSTGRES_FIELD,
  column: POSTGRES_FIELD,
  constraint: POSTGRES_FIELD,
});

const SERIALIZATION_FAILURE = "40001";
const DEADLOCK_DETECTED = "40P01";
const UNIQUE_VIOLATION = "23505";

const UNREACHABLE_SQLSTATE = /^(?:08|28|53|57P)/u;
const CONNECTION_FAILURE = z.union([
  z.object({
    code: z.enum([
      "ECONNREFUSED",
      "ECONNRESET",
      "ETIMEDOUT",
      "ENOTFOUND",
      "EHOSTUNREACH",
      "ENETUNREACH",
      "EPIPE",
    ]),
  }),
  z.object({
    message: z
      .string()
      .regex(/^(?:Connection terminated|timeout exceeded when trying)/u),
  }),
]);

function postgresError(
  error: unknown,
): z.infer<typeof POSTGRES_ERROR> | undefined {
  return POSTGRES_ERROR.safeParse(
    error instanceof DrizzleQueryError ? error.cause : error,
  ).data;
}

function isTransactionConflict(error: unknown): boolean {
  const code = postgresError(error)?.code;
  return code === SERIALIZATION_FAILURE || code === DEADLOCK_DETECTED;
}

function databaseErrorCase(error: unknown): DatabaseErrorCase | undefined {
  if (error instanceof DrizzleQueryError) {
    return databaseErrorCase(error.cause) ?? "database-unreachable";
  }
  if (CONNECTION_FAILURE.safeParse(error).success) {
    return "database-unreachable";
  }
  const answer = postgresError(error);
  if (answer === undefined) {
    return undefined;
  }
  if (UNREACHABLE_SQLSTATE.test(answer.code ?? "")) {
    return "database-unreachable";
  }
  return "database-query-failed";
}

function postgresDetails(
  error: Error,
): Readonly<
  Record<
    "severity" | "hint" | "table" | "column" | "constraint",
    string | undefined
  >
> {
  const fields = postgresError(error);
  return {
    severity: fields?.severity,
    hint: fields?.hint,
    table: fields?.table,
    column: fields?.column,
    constraint: fields?.constraint,
  };
}

export {
  databaseErrorCase,
  isTransactionConflict,
  postgresDetails,
  postgresError,
  UNIQUE_VIOLATION,
};

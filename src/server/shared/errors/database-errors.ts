// What the errors of a query to PostgreSQL look like: drizzle's
// DrizzleQueryError around a native PostgreSQL error, which carries
// PostgreSQL's fields, or around the connection failure that stopped the
// driver. This module knows their cases and which fields are safe to log.

import { DrizzleQueryError } from "drizzle-orm";
import { z } from "zod";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

type DatabaseErrorCase = Extract<
  AppErrorCase,
  "database-unreachable" | "database-query-failed"
>;

// A text field of PostgreSQL's error, which the driver leaves undefined when
// PostgreSQL didn't send it.
const POSTGRES_FIELD = z.string().optional().catch(undefined);

// The fields of a native PostgreSQL error, checked by shape so that no
// driver class needs loading to recognize one.
const POSTGRES_ERROR = z.object({
  name: z.literal("error"),
  message: z.string(),
  code: POSTGRES_FIELD,
  severity: POSTGRES_FIELD,
  detail: POSTGRES_FIELD,
  hint: POSTGRES_FIELD,
});

// SQLSTATE classes 08 connection exception, 28 invalid authorization,
// 53 insufficient resources and 57P operator intervention (shutdown).
const UNREACHABLE_SQLSTATE = /^(?:08|28|53|57P)/u;
const CONNECTION_FAILURE = z.object({
  code: z.enum([
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "ENOTFOUND",
    "EHOSTUNREACH",
    "ENETUNREACH",
    "EPIPE",
  ]),
});

// The case of a failed database query, or undefined if error didn't come
// from one.
function databaseErrorCase(error: unknown): DatabaseErrorCase | undefined {
  if (error instanceof DrizzleQueryError) {
    return databaseErrorCase(error.cause) ?? "database-query-failed";
  }
  if (CONNECTION_FAILURE.safeParse(error).success) {
    return "database-unreachable";
  }
  const postgresError = POSTGRES_ERROR.safeParse(error).data;
  if (postgresError === undefined) {
    return undefined;
  }
  if (UNREACHABLE_SQLSTATE.test(postgresError.code ?? "")) {
    return "database-unreachable";
  }
  return "database-query-failed";
}

// PostgreSQL's fields worth logging beside an error's name, message and code.
// Each is undefined on any other error.
function postgresDetails(
  error: Error,
): Readonly<Record<"severity" | "detail" | "hint", string | undefined>> {
  const fields = POSTGRES_ERROR.safeParse(error).data;
  return {
    severity: fields?.severity,
    detail: fields?.detail,
    hint: fields?.hint,
  };
}

export { databaseErrorCase, postgresDetails };

// What the app makes of a failed query, and what it says about it.
import { DrizzleQueryError } from "drizzle-orm";
import { expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/util/shared/app-error.ts";

test("a connection that drops is an unreachable database", () => {
  const dropped = new Error("Connection terminated unexpectedly");

  expect(databaseErrorCase(dropped)).toBe("database-unreachable");
  expect(
    databaseErrorCase(new DrizzleQueryError("select 1", [], dropped)),
  ).toBe("database-unreachable");
  expect(databaseErrorCase(new Error("Something else"))).toBeUndefined();
});

test("a failed query names its constraint and none of its values", async () => {
  const { email } = await testUser();
  const log = spyOnErrorLog();
  const failure = await withAppErrors("saveUser", () =>
    getDb().insert(users).values({ email }),
  ).catch((error: unknown) => error);
  const logged = JSON.stringify(log.mock.calls);

  expect(logged).toContain("users_email_unique");
  expect(logged).not.toContain(email);
  expect(failure).toBeInstanceOf(AppError);
  // Next prints a thrown error with its causes.
  expect(failure).not.toHaveProperty("cause");
});

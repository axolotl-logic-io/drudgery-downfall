import { DrizzleQueryError, sql } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import {
  namedError,
  newErrorName,
  savedErrors,
} from "#tests/runners/vitest/server/features/analytics/saved-errors-test-kit.ts";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { errorEvents } from "@/server/shared/db/tables/tracked-errors.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import {
  toAppError,
  withAppErrors,
} from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/util/shared/app-error.ts";

const SECRET = "marked-secret";

describe(logFailure, () => {
  test("prints the failure, and saves it once", async () => {
    const print = spyOnErrorLog();
    const { id: account } = await testUser();
    const name = newErrorName();
    const error = namedError(name);
    logFailure("app-error", "unknown", { operation: "test", account }, error);
    logFailure("app-error", "unknown", "test", error);

    await expect(savedErrors(name)).resolves.toMatchObject([
      {
        group: { source: "server", operation: "test", message: "It broke" },
        event: {
          userId: account,
          count: 1,
          details: { label: "app-error", kind: "unknown" },
        },
      },
    ]);
    expect(print).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(print.mock.calls)).not.toContain(account);
  });

  test("a failed save prints one line and is not saved itself", async () => {
    const print = spyOnErrorLog();
    vi.spyOn(getDb(), "transaction").mockRejectedValue(new Error("down"));
    logFailure("app-error", "unknown", "test", namedError(newErrorName()));
    await afterTasksDone();

    expect(print.mock.calls.map(([line]) => String(line))).toStrictEqual([
      "[app-error] unknown in test",
      "[tracking-error] unsaved in saveError",
    ]);
  });
});

describe(toAppError, () => {
  test("only prints an outage, because a save would fail too", async () => {
    const print = spyOnErrorLog();
    const transaction = vi.spyOn(getDb(), "transaction");
    const outage = Object.assign(new Error("connect"), {
      code: "ECONNREFUSED",
    });
    toAppError(outage, "test");
    toAppError(new DrizzleQueryError("select 1", [], outage), "test");
    await afterTasksDone();

    expect(print).toHaveBeenCalledTimes(2);
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe(withAppErrors, () => {
  test("saves the account without changing what is thrown", async () => {
    spyOnErrorLog();
    const { id: account } = await testUser();
    const name = newErrorName();

    await expect(
      withAppErrors("test", () => Promise.reject(namedError(name)), account),
    ).rejects.toThrow(AppError);
    await expect(savedErrors(name)).resolves.toMatchObject([
      { event: { userId: account } },
    ]);
  });
});

describe(writeTransaction, () => {
  test("saves a failed query without the values in it", async () => {
    spyOnErrorLog();
    const { id: account } = await testUser();

    await expect(
      writeTransaction(
        "test",
        (tx) => tx.execute(sql`select ${SECRET}::uuid`),
        account,
      ),
    ).rejects.toThrow("database-query-failed");

    await afterTasksDone();
    const rows = await getDb()
      .select()
      .from(errorEvents)
      .where(sql`${errorEvents.userId} = ${account}`);

    expect(rows).toMatchObject([
      { details: { query: "select $1::uuid", code: "22P02" } },
    ]);
    expect(JSON.stringify(rows)).not.toContain(SECRET);
  });
});

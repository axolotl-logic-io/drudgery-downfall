// The lock that keeps two runs from using one test database at once, against
// a scratch database's name. The run these tests belong to holds the server
// test database itself.
import { once } from "node:events";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import { DatabaseInUseError, holdDatabase } from "#scripts/db/database-lock.ts";
import { localDatabase, scratchDatabase } from "#scripts/db/database-names.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";

const OTHER_RUN_PID = 4242;
const LOCK_MODULE: string = pathToFileURL(
  join(ROOT, "scripts/db/database-lock.ts"),
).href;

// Names the database, the run that has it and what to do.
const REFUSAL =
  /pb_server_held: PID 4242 in [^.]+\. .*Retry after that run stops\./u;

describe("the test database lock", () => {
  test("refuses a second run and says which run has the database", async () => {
    const database = scratchDatabase("held");
    const first = await holdDatabase(database, OTHER_RUN_PID);
    try {
      const second = holdDatabase(database);

      await expect(second).rejects.toThrow(DatabaseInUseError);
      await expect(second).rejects.toThrow(REFUSAL);
    } finally {
      await first.release();
    }
  });

  test("lets the next run in once the first releases the database", async () => {
    const database = scratchDatabase("released");
    const first = await holdDatabase(database);
    await first.release();

    const second = await holdDatabase(database);

    await expect(second.release()).resolves.toBeUndefined();
  });

  test("gives each database a lock of its own", async () => {
    const first = await holdDatabase(scratchDatabase("one"));
    try {
      const second = await holdDatabase(scratchDatabase("two"));

      await expect(second.release()).resolves.toBeUndefined();
    } finally {
      await first.release();
    }
  });

  test("frees the database of a run that is killed", async () => {
    const database = scratchDatabase("killed");
    const run = subprocesses().start(process.execPath, [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "--input-type=module",
      "--eval",
      `const { holdDatabase } = await import(${JSON.stringify(LOCK_MODULE)});
       await holdDatabase(${JSON.stringify(database)});
       console.log("held");`,
    ]);
    try {
      await run.whileRunning(once(run.stdout, "data"), "the run's lock");

      await expect(holdDatabase(database)).rejects.toThrow(DatabaseInUseError);
    } finally {
      await run.close();
    }

    // PostgreSQL notices the closed connection a moment after the kill.
    await expect
      .poll(async () => {
        const next = await holdDatabase(database);
        await next.release();
        return "taken";
      })
      .toBe("taken");
  });

  test("holds the server test database while its suite runs", async () => {
    await expect(holdDatabase(localDatabase("server"))).rejects.toThrow(
      DatabaseInUseError,
    );
  });
});

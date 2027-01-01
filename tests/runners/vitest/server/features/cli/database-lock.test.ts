import { once } from "node:events";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { DatabaseInUseError, holdDatabase } from "@/cli/drudgery-db/shared/database-lock.ts";
import { localDatabase } from "@/cli/drudgery-db/shared/database-names.mts";

const OTHER_RUN_PID = 4242;
const LOCK_MODULE: string = pathToFileURL(
  join(ROOT, "src/cli/drudgery-db/shared/database-lock.ts"),
).href;

const REFUSAL = /pb_server\w*_held: PID 4242 in [^.]+\. .*Retry after that run stops\./u;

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
      "--import",
      join(ROOT, "src/cli/base/site-imports.mts"),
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

    await expect
      .poll(async () => {
        const next = await holdDatabase(database);
        await next.release();
        return "taken";
      })
      .toBe("taken");
  });

  test("holds the server test database while its suite runs", async () => {
    await expect(holdDatabase(localDatabase("server", ROOT))).rejects.toThrow(DatabaseInUseError);
  });
});

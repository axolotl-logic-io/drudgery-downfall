// The pinned-version check the local database scripts and the test setup
// make on each connection, and what db:up says when it can't start a server.
import { join } from "node:path";
import process from "node:process";
import { describe, expect, it as test } from "vitest";
import { localDatabase, SERVER_VERSION } from "#scripts/db/database-names.ts";
import { pinnedVersionProblem } from "#scripts/db/local-databases.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";

const DATABASE_UP = join(ROOT, "scripts/db/up.ts");

const STAND_IN_VERSION = "17.12";

describe("the pinned server version check", () => {
  test("refuses a server that reports another version than the image's", () => {
    const database = localDatabase("server");
    const problem = pinnedVersionProblem(database, STAND_IN_VERSION);

    expect(problem).toContain(`127.0.0.1:${new URL(database.url).port}`);
    expect(problem).toContain(`PostgreSQL ${STAND_IN_VERSION}`);
    expect(problem).toContain(`runs ${SERVER_VERSION}`);
    expect(problem).toContain("free the port");
  });

  test("accepts a server at the image's version", () => {
    expect(
      pinnedVersionProblem(localDatabase("dev"), SERVER_VERSION),
    ).toBeUndefined();
  });
});

describe("db:up", () => {
  test("says what to check when a server doesn't start", async () => {
    // No docker command is on this PATH, so nothing can start.
    const run = await subprocesses().run(
      "env",
      [`PATH=${join(ROOT, "no-such-folder")}`, process.execPath, DATABASE_UP],
      { allowFailure: true },
    );

    expect(run.stderr).toContain(
      "The server in compose.dev-db.yml didn't start.",
    );
    expect(run.stderr).toContain("no other program holds the server's port");
    expect(run.status).toBe(1);
  });

  test("says how to run it and exits 2 when it gets an argument", async () => {
    const run = await subprocesses().run(
      process.execPath,
      [
        // package.json has no "type", so Node warns when it loads its
        // scripts.
        "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
        DATABASE_UP,
        "extra",
      ],
      { allowFailure: true },
    );

    expect(run.stderr).toBe("Usage: mise run db:up\n");
    expect(run.status).toBe(2);
  });
});

// The pinned-version check the local database scripts and the test setup
// make on each connection, which development database a checkout has, and what
// db:up says when it can't start a server.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { describe, expect, onTestFinished, it as test } from "vitest";
import {
  developmentDatabase,
  isLocalDatabaseName,
  localDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
} from "#scripts/db/database-names.ts";
import { pinnedVersionProblem } from "#scripts/db/local-databases.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import {
  ensureScratchDirectory,
  scratchDirectory,
} from "#tests/shared/scratch-directory.mts";

const DATABASE_UP = join(ROOT, "scripts/db/up.ts");

const STAND_IN_VERSION = "17.12";
const DEVELOPMENT_SERVER = "127.0.0.1:5434";
const READABLE_NAME = /^pb_dev_noel_recheer_[\da-f]{12}$/u;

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
      pinnedVersionProblem(localDatabase("server"), SERVER_VERSION),
    ).toBeUndefined();
  });
});

describe("a checkout's development database", () => {
  function checkoutFolder(): string {
    const folder = scratchDirectory("checkout");
    onTestFinished(() => {
      rmSync(folder, { recursive: true, force: true });
    });
    return folder;
  }

  test("is pb_dev for the main checkout", () => {
    const folder = checkoutFolder();
    ensureScratchDirectory(join(folder, ".git"));
    const database = developmentDatabase(folder);

    expect(database.name).toBe("pb_dev");
    expect(database.checkout).toBeUndefined();
    expect(new URL(database.url)).toMatchObject({
      host: DEVELOPMENT_SERVER,
      pathname: "/pb_dev",
    });
  });

  test("is a worktree's own, with the worktree's path", () => {
    const folder = checkoutFolder();
    writeFileSync(join(folder, ".git"), "gitdir: elsewhere\n");
    const name = worktreeDatabaseName(folder);
    const database = developmentDatabase(folder);

    expect(database.name).toBe(name);
    expect(database.checkout).toBe(folder);
    expect(new URL(database.url)).toMatchObject({
      host: DEVELOPMENT_SERVER,
      pathname: `/${name}`,
    });
  });

  test("has a readable name that differs for each path", () => {
    const name = worktreeDatabaseName("/one/Noel-recheer");

    expect(name).toMatch(READABLE_NAME);
    expect(worktreeDatabaseName("/two/Noel-recheer")).not.toBe(name);
  });

  // isLocalDatabaseName also refuses a name that PostgreSQL would cut.
  test.for([
    `/worktrees/${"long-name-".repeat(10)}`,
    "/worktrees/été; drop",
    "/worktrees/木",
  ])("has a valid name for %s", (path) => {
    expect(isLocalDatabaseName(worktreeDatabaseName(path))).toBe(true);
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

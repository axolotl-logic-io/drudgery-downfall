// The pinned-version check the local database scripts and the test setup
// make on each connection, which development database a checkout has, and what
// db:up and setup say when a step fails.
import { copyFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { describe, expect, onTestFinished, it as test, vi } from "vitest";
import {
  developmentDatabase,
  isLocalDatabaseName,
  localDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
} from "#scripts/db/database-names.ts";
import { pinnedVersionProblem } from "#scripts/db/local-databases.ts";
import { runCommand } from "#scripts/development/steps.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import {
  copyScratchTree,
  ensureScratchDirectory,
  scratchDirectory,
} from "#tests/shared/scratch-directory.mts";

const DATABASE_UP = join(ROOT, "scripts/db/up.ts");

const STEP_LIMIT_MS = 50;
// Stands in for npm, docker and mise, and fails at one command.
const TOOL = `#!/bin/sh
echo "output of $*"
[ "$*" != "$FAILING_COMMAND" ]
`;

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

describe("setup", () => {
  test.for([
    {
      command: "ci",
      failure: "npm ci failed.",
      success: "Dependency install:",
    },
    {
      command: "run db:up",
      failure: "The database servers didn't start.",
      success: "Database servers:",
    },
    {
      command: "run db:migrate",
      failure: "The development database wasn't migrated.",
      success: "Development database:",
    },
    {
      command: "run browsers:install",
      failure: "Playwright's Chromium wasn't installed.",
      success: "Test browsers:",
    },
  ])(
    "says that the step $command failed, and shows its output",
    async ({ command, failure, success }) => {
      const checkout = scratchDirectory("setup");
      onTestFinished(() => {
        rmSync(checkout, { recursive: true, force: true });
      });
      await copyScratchTree(join(ROOT, "scripts"), join(checkout, "scripts"));
      copyFileSync(join(ROOT, "package.json"), join(checkout, "package.json"));
      const tools = join(checkout, "tools");
      ensureScratchDirectory(tools);
      for (const tool of ["npm", "docker", "mise"]) {
        writeFileSync(join(tools, tool), TOOL, { mode: 0o700 });
      }

      const run = await subprocesses().run(
        "env",
        [
          `PATH=${tools}`,
          `FAILING_COMMAND=${command}`,
          process.execPath,
          join(checkout, "scripts/setup.ts"),
        ],
        { allowFailure: true },
      );

      expect(run.stderr).toContain(failure);
      expect(run.stdout).toContain(`output of ${command}\n`);
      expect(`${run.stdout}${run.stderr}`).not.toContain(success);
      expect(run.status).toBe(1);
    },
  );

  test("says that a command reached its time limit", () => {
    const print = vi.spyOn(console, "error").mockReturnValue();

    expect(runCommand("sleep", ["10"], { timeout: STEP_LIMIT_MS })).toBe(
      "failed",
    );
    expect(print).toHaveBeenCalledExactlyOnceWith(
      "sleep 10 was stopped at its time limit.",
    );
  });
});

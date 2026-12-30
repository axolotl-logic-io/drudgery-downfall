import { copyFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { describe, expect, onTestFinished, it as test } from "vitest";
import {
  developmentDatabase,
  isLocalDatabaseName,
  localDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
} from "#scripts/db/database-names.mts";
import { pinnedVersionProblem } from "#scripts/db/local-databases.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import {
  copyScratchTree,
  ensureScratchDirectory,
  scratchDirectory,
} from "#tests/shared/scratch-directory.mts";

const DATABASE_UP = join(ROOT, "scripts/db/up.ts");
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

  test.for([`/worktrees/${"long-name-".repeat(10)}`, "/worktrees/été; drop", "/worktrees/木"])(
    "has a valid name for %s",
    (path) => {
      expect(isLocalDatabaseName(worktreeDatabaseName(path))).toBe(true);
    },
  );
});

describe("db:up", () => {
  test("says what to check when a server doesn't start", async () => {
    const run = await subprocesses().run(
      "env",
      [`PATH=${join(ROOT, "no-such-folder")}`, process.execPath, DATABASE_UP],
      { allowFailure: true },
    );

    expect(run.stderr).toContain("The server in compose.dev-db.yml didn't start.");
    expect(run.stderr).toContain("no other program holds the server's port");
    expect(run.status).toBe(1);
  });
});

describe("setup", () => {
  test("says that a step failed, and shows its output", async () => {
    const checkout = scratchDirectory("setup");
    onTestFinished(() => {
      rmSync(checkout, { recursive: true, force: true });
    });
    await copyScratchTree(join(ROOT, "scripts"), join(checkout, "scripts"));
    await copyScratchTree(join(ROOT, "src/shared"), join(checkout, "src/shared"));
    copyFileSync(join(ROOT, "package.json"), join(checkout, "package.json"));
    const tools = join(checkout, "tools");
    ensureScratchDirectory(tools);
    for (const tool of ["npm", "docker", "mise"]) {
      writeFileSync(join(tools, tool), TOOL, { mode: 0o700 });
    }

    const run = await subprocesses().run(
      "env",
      [`PATH=${tools}`, "FAILING_COMMAND=ci", process.execPath, join(checkout, "scripts/setup.ts")],
      { allowFailure: true },
    );

    expect(run.stderr).toContain("npm ci failed.");
    expect(run.stdout).toContain("output of ci\n");
    expect(`${run.stdout}${run.stderr}`).not.toContain("Dependency install:");
    expect(run.status).toBe(1);
  });
});

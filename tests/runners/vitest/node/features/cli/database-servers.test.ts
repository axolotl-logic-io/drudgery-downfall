import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, onTestFinished, it as test } from "vitest";
import { ensureScratchDirectory, scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { ROOT } from "@/cli/base/repository-root.mts";
import {
  developmentDatabase,
  isLocalDatabaseName,
  localDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
} from "@/cli/drudgery-db/shared/database-names.mts";
import {
  doesDatabaseExist,
  pinnedVersionProblem,
} from "@/cli/drudgery-db/shared/local-databases.ts";

const STAND_IN_VERSION = "17.12";
const SERVER = "127.0.0.1:5434";
const LONGEST_SUFFIX = 23;
const READABLE_NAME = /^pb_dev_noel_recheer_[\da-f]{12}$/u;

describe("the pinned server version check", () => {
  test("refuses a server that reports another version than the image's", () => {
    const database = localDatabase("server", ROOT);
    const problem = pinnedVersionProblem(database, STAND_IN_VERSION);

    expect(problem).toContain(`127.0.0.1:${new URL(database.url).port}`);
    expect(problem).toContain(`PostgreSQL ${STAND_IN_VERSION}`);
    expect(problem).toContain(`runs ${SERVER_VERSION}`);
    expect(problem).toContain("free the port");
  });
});

function checkoutFolder(): string {
  const folder = scratchDirectory("checkout");
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  return folder;
}

describe("a checkout's development database", () => {
  test("is pb_dev for the main checkout", () => {
    const folder = checkoutFolder();
    ensureScratchDirectory(join(folder, ".git"));
    const database = developmentDatabase(folder);

    expect(database.name).toBe("pb_dev");
    expect(database.checkout).toBeUndefined();
    expect(new URL(database.url)).toMatchObject({
      host: SERVER,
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
      host: SERVER,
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

describe.for(["server", "playwright"] as const)("a checkout's %s test database", (role) => {
  test("has a fixed name for the main checkout", () => {
    const folder = checkoutFolder();
    ensureScratchDirectory(join(folder, ".git"));
    const database = localDatabase(role, folder);

    expect(database.name).toBe(`pb_${role}`);
    expect(database.checkout).toBeUndefined();
    expect(new URL(database.url).host).toBe(SERVER);
  });

  test("is a worktree's own, on the same server", () => {
    const folder = checkoutFolder();
    writeFileSync(join(folder, ".git"), "gitdir: elsewhere\n");
    const database = localDatabase(role, folder);

    expect(database.name).toBe(worktreeDatabaseName(folder, role));
    expect(database.checkout).toBe(folder);
    expect(new URL(database.url).host).toBe(SERVER);
  });

  test("leaves room in its name for a scratch database's suffix", () => {
    const name = worktreeDatabaseName(`/worktrees/${"long-name-".repeat(10)}`, role);

    expect(isLocalDatabaseName(`${name}_${"x".repeat(LONGEST_SUFFIX)}`)).toBe(true);
  });
});

test("a command says how to start a server that isn't running", async () => {
  const url = "postgres://postgres:postgres@127.0.0.1:1/pb_dev";

  await expect(doesDatabaseExist({ name: "pb_dev", url })).rejects.toThrow(
    "No database server is running on 127.0.0.1:1. Start Docker, then run docker compose up -d.",
  );
});

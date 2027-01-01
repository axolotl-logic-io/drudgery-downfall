import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { ensureScratchDirectory, scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import {
  type LocalDatabase,
  localDatabase,
  worktreeDatabaseName,
} from "@/cli/drudgery-db/shared/database-names.mts";
import {
  abandonedDatabases,
  doesDatabaseExist,
  dropDatabase,
  resetDatabase,
} from "@/cli/drudgery-db/shared/local-databases.ts";

const SERVER = localDatabase("server", ROOT);

function databaseNamed(name: string, checkout: string): LocalDatabase {
  return { name, url: new URL(`/${name}`, SERVER.url).href, checkout };
}

function worktreeDatabases(checkout: string): LocalDatabase[] {
  const server = worktreeDatabaseName(checkout, "server");
  return [
    worktreeDatabaseName(checkout),
    server,
    `${server}_scratch`,
    worktreeDatabaseName(checkout, "playwright"),
  ].map((name) => databaseNamed(name, checkout));
}

function goneFolder(): string {
  const folder = scratchDirectory("worktree");
  const path = `${folder}/Drudgery's worktree`;
  rmSync(folder, { recursive: true });
  return path;
}

// A full migration holds thousands of locks. Several at once, here and in other
// worktrees, would use up the server's lock table.
function noMigrations(): string {
  const folder = scratchDirectory("no-migrations");
  ensureScratchDirectory(join(folder, "meta"));
  writeFileSync(join(folder, "meta", "_journal.json"), JSON.stringify({ entries: [] }));
  return folder;
}

let existingFolder: string;
let migrations: string;
let abandoned: LocalDatabase[];
let kept: LocalDatabase[];

beforeEach(async () => {
  existingFolder = scratchDirectory("worktree");
  migrations = noMigrations();
  abandoned = worktreeDatabases(goneFolder());
  const unowned = worktreeDatabaseName(goneFolder());
  const { name, url } = databaseNamed(unowned, "");
  kept = [
    ...worktreeDatabases(existingFolder),
    { name, url },
    { ...scratchDatabase("cleanup"), checkout: goneFolder() },
  ];
  await Promise.all(
    [...abandoned, ...kept].map(async (database) => {
      await resetDatabase(database, migrations);
    }),
  );
});

afterEach(async () => {
  await Promise.all([...abandoned, ...kept].map(dropDatabase));
  rmSync(existingFolder, { recursive: true });
  rmSync(migrations, { recursive: true });
});

// Runs in other worktrees share this server, so these tests must not drop every
// database that the list names.
describe("the list of abandoned databases", () => {
  test("has each of a worktree's databases once its folder is gone, and no other", async () => {
    const listed = await abandonedDatabases(SERVER);

    expect(listed).toStrictEqual(expect.arrayContaining(abandoned));

    const names = listed.map(({ name }) => name);
    for (const { name } of kept) {
      expect(names).not.toContain(name);
    }
  });

  test("names databases that can be dropped", async () => {
    const ownNames = new Set(abandoned.map(({ name }) => name));
    const listed = (await abandonedDatabases(SERVER)).filter(({ name }) => ownNames.has(name));
    await Promise.all(listed.map(dropDatabase));

    await expect(Promise.all(abandoned.map(doesDatabaseExist))).resolves.toStrictEqual(
      abandoned.map(() => false),
    );
  });
});

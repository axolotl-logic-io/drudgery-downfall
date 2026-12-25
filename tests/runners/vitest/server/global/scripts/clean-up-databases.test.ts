// mise run db:cleanup, against databases on the test server that are named like
// worktrees' development databases.
import { rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { cleanUpDatabases } from "#scripts/db/cleanup.ts";
import {
  type LocalDatabase,
  localDatabase,
  scratchDatabase,
  worktreeDatabaseName,
} from "#scripts/db/database-names.ts";
import {
  doesDatabaseExist,
  dropDatabase,
  resetDatabase,
} from "#scripts/db/local-databases.ts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";

const SERVER = localDatabase("server");

function worktreeDatabase(checkout: string): LocalDatabase {
  const name = worktreeDatabaseName(checkout);
  return { name, url: new URL(`/${name}`, SERVER.url).href, checkout };
}

function goneFolder(): string {
  const folder = scratchDirectory("worktree");
  // An apostrophe has to survive being saved.
  const path = `${folder}/Drudgery's worktree`;
  rmSync(folder, { recursive: true });
  return path;
}

let existingFolder: string;
let abandoned: LocalDatabase;
let kept: LocalDatabase[];

beforeEach(async () => {
  existingFolder = scratchDirectory("worktree");
  abandoned = worktreeDatabase(goneFolder());
  const { name, url } = worktreeDatabase(goneFolder());
  kept = [
    worktreeDatabase(existingFolder),
    // No saved path.
    { name, url },
    // Not a worktree's name.
    { ...scratchDatabase("cleanup"), checkout: goneFolder() },
  ];
  await Promise.all(
    [abandoned, ...kept].map(async (database) => {
      await resetDatabase(database);
    }),
  );
});

afterEach(async () => {
  await Promise.all([abandoned, ...kept].map(dropDatabase));
  rmSync(existingFolder, { recursive: true });
});

describe("database cleanup", () => {
  test("lists a worktree's database once its folder is gone, and keeps it", async () => {
    const listed = await cleanUpDatabases(SERVER, false);

    expect(listed).toContainEqual(abandoned);

    const names = listed.map(({ name }) => name);
    for (const { name } of kept) {
      expect(names).not.toContain(name);
    }

    await expect(doesDatabaseExist(abandoned)).resolves.toBe(true);
  });

  test("drops only the listed databases when asked", async () => {
    await expect(cleanUpDatabases(SERVER, true)).resolves.toContainEqual(
      abandoned,
    );
    await expect(doesDatabaseExist(abandoned)).resolves.toBe(false);
    await expect(
      Promise.all(kept.map(doesDatabaseExist)),
    ).resolves.toStrictEqual([true, true, true]);
  });
});

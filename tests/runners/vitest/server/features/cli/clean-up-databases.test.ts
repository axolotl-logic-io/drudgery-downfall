import { rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { cleanUpDatabases } from "@/cli/drudgery-db/features/databases/cleanup.ts";
import {
  type LocalDatabase,
  localDatabase,
  scratchDatabase,
  worktreeDatabaseName,
} from "@/cli/drudgery-db/shared/database-names.mts";
import {
  doesDatabaseExist,
  dropDatabase,
  resetDatabase,
} from "@/cli/drudgery-db/shared/local-databases.ts";

const SERVER = localDatabase("server");

function worktreeDatabase(checkout: string): LocalDatabase {
  const name = worktreeDatabaseName(checkout);
  return { name, url: new URL(`/${name}`, SERVER.url).href, checkout };
}

function goneFolder(): string {
  const folder = scratchDirectory("worktree");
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
    { name, url },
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
    await expect(cleanUpDatabases(SERVER, true)).resolves.toContainEqual(abandoned);
    await expect(doesDatabaseExist(abandoned)).resolves.toBe(false);
    await expect(Promise.all(kept.map(doesDatabaseExist))).resolves.toStrictEqual([
      true,
      true,
      true,
    ]);
  });
});

import { readdir, realpath, symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import programs from "#tools/package.json" with { type: "json" };
import { ROOT } from "@/cli/base/repository-root.mts";

describe("an installed program", () => {
  test.for([
    ["drudgery", "drudgery login"],
    ["drudgery-dashboard", "--include-tests"],
    ["drudgery-db", "drudgery-db migrate"],
    ["drudgery-ops", "drudgery-ops accounts"],
    ["drudgery-simulation", "drudgery-simulation prioritize"],
  ] as const)("%s starts from another folder", async ([program, help], { signal }) => {
    const folder = scratchDirectory("installed-program");
    const link = join(folder, program);
    await symlink(join(ROOT, "src/cli", program, "main.ts"), link);

    const { stdout, stderr } = await subprocesses().run(link, ["help"], {
      cwd: folder,
      signal,
    });

    expect(stderr).toBe("");
    expect(stdout).toContain(help);
  });
});

describe("npx", () => {
  test("knows every program in src/cli", async () => {
    const folders = await readdir(join(ROOT, "src/cli"));

    expect(Object.keys(programs.bin)).toStrictEqual(
      expect.arrayContaining(folders.filter((folder) => folder.startsWith("drudgery"))),
    );
  });

  // If this fails, run npm rebuild @drudgery-downfall/tools.
  test.for(Object.keys(programs.bin))("runs this checkout's own code for %s", async (program) => {
    const linked = await realpath(join(ROOT, "node_modules/.bin", program));

    expect(linked).toBe(await realpath(join(ROOT, "tools", program)));
    expect(linked.startsWith(join(await realpath(ROOT), "node_modules"))).toBe(false);
  });
});

import { symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";

describe("an installed program", () => {
  test.for([
    ["drudgery", "drudgery login"],
    ["drudgery-dashboard", "--include-tests"],
    ["drudgery-simulation", "drudgery-simulation prioritize"],
  ] as const)(
    "%s starts from another folder",
    async ([program, help], { signal }) => {
      const folder = scratchDirectory("installed-program");
      const link = join(folder, program);
      await symlink(join(ROOT, "src/cli", program, "main.ts"), link);

      const { stdout, stderr } = await subprocesses().run(link, ["help"], {
        cwd: folder,
        signal,
      });

      expect(stderr).toBe("");
      expect(stdout).toContain(help);
    },
  );
});

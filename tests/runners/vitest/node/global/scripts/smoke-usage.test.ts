// The workflows run the smoke test with plain Node, which can't resolve the
// "@/" alias. Vitest can, so only starting the command shows that every
// module it loads avoids that alias.
import { join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";

const COMMAND = join(ROOT, "scripts/release/smoke.ts");

test("the smoke test starts under plain Node", async ({ signal }) => {
  const { status, stderr } = await subprocesses().run(
    process.execPath,
    [COMMAND],
    { allowFailure: true, signal },
  );

  expect(stderr).toContain("Usage: mise run release:smoke");
  expect(status).toBe(2);
});

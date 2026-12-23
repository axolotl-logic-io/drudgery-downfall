// The workflows run the smoke test with plain Node, which can't resolve the
// "@/" alias. Vitest can, so only starting the command shows that every
// module it loads uses relative imports.
import process from "node:process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { subprocesses } from "../../../support/subprocess-test-kit.mts";

const COMMAND = fileURLToPath(
  new URL("../../../../scripts/release/smoke.ts", import.meta.url),
);

test("the smoke test starts under plain Node", async ({ signal }) => {
  const { status, stderr } = await subprocesses().run(
    process.execPath,
    [COMMAND],
    { allowFailure: true, signal },
  );

  expect(stderr).toContain("Usage: mise run release:smoke");
  expect(status).toBe(2);
});

// The workflows run the smoke test with plain Node, which can't resolve the
// "@/" alias. Vitest can, so only starting the command shows that every
// module it loads avoids that alias.
import { join } from "node:path";
import process from "node:process";
import { describe, expect, test } from "vitest";
import { ROOT } from "#scripts/repository-root.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";

const COMMAND = join(ROOT, "scripts/release/smoke.ts");

describe("the smoke test command", () => {
  test("starts under plain Node", async ({ signal }) => {
    const { status, stderr } = await subprocesses().run(
      process.execPath,
      [COMMAND],
      { allowFailure: true, signal },
    );

    expect(stderr).toContain("Usage: mise run release:smoke");
    expect(status).toBe(2);
  });

  // Nothing answers at this address, so every check that runs is reported.
  test.for([
    ["checks the database by default", [], true],
    ["leaves the database out only when asked", ["--without-database"], false],
  ] as const)("%s", async ([, options, isChecked], { signal }) => {
    const { status, stderr } = await subprocesses().run(
      process.execPath,
      [COMMAND, ...options, "http://127.0.0.1:1"],
      { allowFailure: true, signal },
    );

    expect(stderr).toContain("GET /login: request failed");
    expect(stderr.includes("GET /api/timer/[account]")).toBe(isChecked);
    expect(status).toBe(1);
  });
});

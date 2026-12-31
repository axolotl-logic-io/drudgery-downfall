import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  type SubprocessResult,
  subprocesses,
} from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { ROOT } from "@/cli/base/repository-root.mts";

function smoke(args: readonly string[], signal: AbortSignal): Promise<SubprocessResult> {
  return subprocesses().run(
    join(ROOT, "src/cli/drudgery-ops/main.ts"),
    ["release", "smoke", ...args],
    { allowFailure: true, signal },
  );
}

describe("drudgery-ops release smoke", () => {
  test.for([
    ["checks the database by default", [], true],
    ["leaves the database out only when asked", ["--without-database"], false],
  ] as const)("%s", async ([, options, isChecked], { signal }) => {
    const { status, stderr } = await smoke([...options, "http://127.0.0.1:1"], signal);

    expect(stderr).toContain("GET /login: request failed");
    expect(stderr.includes("GET /api/timer/[account]")).toBe(isChecked);
    expect(status).toBe(1);
  });

  test("asks for the address when there is none", async ({ signal }) => {
    await expect(smoke([], signal)).resolves.toMatchObject({
      status: 2,
      stderr: expect.stringContaining("To see what you can run: drudgery-ops help"),
    });
  });
});

import process from "node:process";
import { describe, expect, test } from "vitest";
import { siteScript } from "#tests/runners/vitest/shared/site-script-test-kit.mts";
import { subprocesses } from "#tests/runners/vitest/shared/subprocess-test-kit.mts";

const COMMAND = "scripts/release/smoke.ts";

describe("the smoke test command", () => {
  test.for([
    ["checks the database by default", [], true],
    ["leaves the database out only when asked", ["--without-database"], false],
  ] as const)("%s", async ([, options, isChecked], { signal }) => {
    const { status, stderr } = await subprocesses().run(
      process.execPath,
      siteScript(COMMAND, [...options, "http://127.0.0.1:1"]),
      { allowFailure: true, signal },
    );

    expect(stderr).toContain("GET /login: request failed");
    expect(stderr.includes("GET /api/timer/[account]")).toBe(isChecked);
    expect(status).toBe(1);
  });

  test("asks for the address when there is none", async ({ signal }) => {
    const { status, stderr } = await subprocesses().run(process.execPath, siteScript(COMMAND, []), {
      allowFailure: true,
      signal,
    });

    expect(stderr).toBe("Usage: mise run release:smoke -- <base url>\n");
    expect(status).toBe(2);
  });
});

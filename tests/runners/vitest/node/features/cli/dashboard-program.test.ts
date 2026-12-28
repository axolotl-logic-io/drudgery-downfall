import process from "node:process";
import { describe, expect, onTestFinished, test } from "vitest";
import { printedBy } from "#tests/runners/vitest/shared/program-test-kit.ts";
import { runDashboard } from "@/cli/drudgery-dashboard/features/analytics/program.tsx";

describe(runDashboard, () => {
  test("shows its options", async () => {
    const { status, stdout } = await printedBy(() => runDashboard(["help"]));
    expect(status).toBe(0);
    expect(stdout).toContain('[choices: "1d", "7d", "30d", "90d"]');
    expect(stdout).toContain("--include-tests");
    expect(stdout).toContain("--exclude-admins");
  });

  test("refuses an option that it lacks", async () => {
    const { status, stderr } = await printedBy(() =>
      runDashboard(["--since", "5d"]),
    );
    expect(status).toBe(2);
    expect(stderr).toContain("drudgery-dashboard help");
  });

  test("needs a terminal", async () => {
    const { isTTY } = process.stdin;
    process.stdin.isTTY = false;
    onTestFinished(() => {
      process.stdin.isTTY = isTTY;
    });
    const { status, stderr } = await printedBy(() => runDashboard([]));
    expect(status).toBe(1);
    expect(stderr).toContain("The dashboard needs a terminal.");
  });
});

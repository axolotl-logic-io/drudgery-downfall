import { describe, expect, test } from "vitest";

const UNRUN_TEST_FILES = Object.keys(
  import.meta.glob([
    "/**/*.{test,spec}.{ts,tsx,mts,sh}",
    "!/node_modules/**",
    "!/tests/runners/shell/**/*.test.sh",
    "!/tests/runners/shell/shell.test.ts",
    "!/tests/runners/vitest/node/**/*.test.{ts,mts}",
    "!/tests/runners/vitest/server/**/*.test.ts",
    "!/tests/runners/vitest/browser/**/*.test.tsx",
    "!/tests/runners/playwright/**/*.spec.ts",
    "!/tests/runners/web-vitals/**/*.spec.ts",
  ]),
);

describe("test files", () => {
  test("each has a runner", () => {
    expect(UNRUN_TEST_FILES).toStrictEqual([]);
  });
});

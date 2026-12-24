import { describe, expect, test } from "vitest";

// The test files that no runner picks up.
const UNRUN_TEST_FILES = Object.keys(
  import.meta.glob([
    "/**/*.{test,spec}.{ts,tsx,mts,sh}",
    "!/node_modules/**",
    "!/tests/runners/shell/**/*.test.sh",
    "!/tests/runners/vitest/node/**/*.test.{ts,mts}",
    "!/tests/runners/vitest/server/**/*.test.ts",
    "!/tests/runners/vitest/browser/**/*.test.tsx",
    "!/tests/runners/playwright/**/*.spec.ts",
  ]),
);
const TEST_HELPERS = Object.keys(
  import.meta.glob([
    "/src/**/fake-*.{ts,tsx}",
    "/src/**/*-fixtures.{ts,tsx}",
    "/src/**/*-samples.{ts,tsx}",
    "/src/**/*-test-kit.{ts,tsx}",
  ]),
);

describe("test files", () => {
  test("each has a runner", () => {
    expect(UNRUN_TEST_FILES).toStrictEqual([]);
  });

  test("src/ holds no test helper", () => {
    expect(TEST_HELPERS).toStrictEqual([]);
  });
});

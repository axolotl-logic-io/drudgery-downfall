import { describe, expect, test } from "vitest";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";

describe("test condition", () => {
  test("a failed test prerequisite reports what was missing", () => {
    expect(() => {
      requireTestCondition(false, "Missing row");
    }).toThrow("Missing row");
  });

  test("a satisfied test prerequisite lets the test continue", () => {
    expect(() => {
      requireTestCondition(true, "Missing row");
    }).not.toThrow();
  });
});

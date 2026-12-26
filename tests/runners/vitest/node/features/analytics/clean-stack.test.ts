import { describe, expect, test } from "vitest";
import { cleanStack } from "@/shared/features/analytics/clean-stack.ts";

const MESSAGE = "Bad task: call my doctor\n    at home (please:1:1)";

describe(cleanStack, () => {
  test("keeps only the places in the code of a Chromium stack", () => {
    const stack = [
      `TypeError: ${MESSAGE}`,
      "    at saveTask (https://site.test/_next/static/chunks/a1.js?dpl=x:10:20)",
      "    at https://site.test/_next/static/chunks/b2.js:3:4",
      "    at async Object.run (/var/task/server.js:5:6)",
    ].join("\n");

    expect(cleanStack(stack, MESSAGE)).toBe(
      [
        "at saveTask (/_next/static/chunks/a1.js:10:20)",
        "at (/_next/static/chunks/b2.js:3:4)",
        "at async Object.run (/var/task/server.js:5:6)",
      ].join("\n"),
    );
  });

  test("reads Firefox and Safari stacks", () => {
    const stack = [
      "saveTask@https://site.test/_next/static/chunks/a1.js:10:20",
      "@https://site.test/_next/static/chunks/b2.js:3:4",
    ].join("\n");

    expect(cleanStack(stack, "")).toBe(
      [
        "at saveTask (/_next/static/chunks/a1.js:10:20)",
        "at (/_next/static/chunks/b2.js:3:4)",
      ].join("\n"),
    );
  });

  test("turns a page's address into its route pattern", () => {
    const stack =
      "    at run (https://site.test/grimoires/11111111-1111-4111-8111-111111111111:1:2)";

    expect(cleanStack(stack, "")).toBe("at run (/grimoires/[grimoireId]:1:2)");
  });

  test("drops the whole message when it isn't where the stack says", () => {
    expect(cleanStack("Error: call my doctor", "")).toBe("");
  });
});

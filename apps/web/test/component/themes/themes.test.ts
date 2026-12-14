import { describe, expect, test } from "vitest";
import { findTheme } from "@/themes/themes.ts";

describe("use_case_choose_theme", () => {
  test.for([
    ["soot-brass", "soot-brass"],
    ["parchment.light", "ivory-vellum"],
    ["parchment.soot-brass", "soot-brass"],
    ["parchment.dark", "espresso-leather"],
    ["dark", "espresso-leather"],
    ["unknown", undefined],
    [undefined, undefined],
  ] as const)("a cookie or Timer link naming %s shows %s", ([saved, theme]) => {
    expect(findTheme(saved)).toBe(theme);
  });
});

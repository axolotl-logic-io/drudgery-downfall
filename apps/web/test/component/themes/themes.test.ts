import { describe, expect, test } from "vitest";
import { findTheme } from "@/shared/presentation/themes/themes.ts";

describe("use_case_choose_theme", () => {
  test.for([
    ["soot-brass", "soot-brass"],
    ["ivory-vellum", "ivory-vellum"],
    ["espresso-leather", "espresso-leather"],
    ["parchment.light", undefined],
    ["parchment.soot-brass", undefined],
    ["dark", undefined],
    ["unknown", undefined],
    [undefined, undefined],
  ] as const)("a cookie or Timer link naming %s shows %s", ([saved, theme]) => {
    expect(findTheme(saved)).toBe(theme);
  });
});

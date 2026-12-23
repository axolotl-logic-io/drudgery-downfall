import { describe, expect, test } from "vitest";
import {
  THEME_ATTRIBUTE,
  themeAttributes,
} from "@/components/features/appearance/theme-choice.ts";
import { findTheme } from "@/components/features/appearance/themes.ts";

describe("use_case_choose_theme", () => {
  test.for([
    ["light", "light"],
    ["dark", "dark"],
    // Names saved before the themes became Light and Dark.
    ["ivory-vellum", "light"],
    ["soot-brass", "dark"],
    ["espresso-leather", "dark"],
    ["parchment.light", undefined],
    ["parchment.soot-brass", undefined],
    ["unknown", undefined],
    [undefined, undefined],
  ] as const)("a cookie or Timer link naming %s shows %s", ([saved, theme]) => {
    expect(findTheme(saved)).toBe(theme);
  });

  test("a Timer link's theme shows while the preferred theme is kept", () => {
    expect(themeAttributes("light", "dark")).toStrictEqual({
      [THEME_ATTRIBUTE]: "dark",
      "data-preferred-theme": "light",
    });
  });

  test("a document with no saved theme names none, so it follows the device", () => {
    expect(themeAttributes(undefined)).toStrictEqual({});
    expect(themeAttributes(undefined, "dark")).toStrictEqual({
      [THEME_ATTRIBUTE]: "dark",
      "data-preferred-theme": "device",
    });
  });
});

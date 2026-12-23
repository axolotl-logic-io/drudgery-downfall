import { describe, expect, test } from "vitest";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const STYLES = Object.values(
  import.meta.glob<string>("/src/**/*.css", {
    eager: true,
    import: "default",
    query: "?raw",
  }),
).join("\n");
const TEXT_SIZES = Array.from(
  STYLES.matchAll(/(?<=^\s*--)text-[a-z]+(?:-[a-z]+)*(?=:)/gmu),
  ([size]) => size,
);

describe("class merging", () => {
  test("caller utilities replace conflicting theme utilities", () => {
    expect(
      mergeClasses(
        "rounded-box p-3.5 text-section-heading text-foreground shadow-control",
        "rounded-none p-0 text-sm shadow-raised",
      ),
    ).toBe("text-foreground rounded-none p-0 text-sm shadow-raised");
  });

  test("the theme has text sizes to check", () => {
    expect(TEXT_SIZES).toContain("text-segmented-tab");
  });

  test.each(TEXT_SIZES)("%s replaces another text size", (size) => {
    expect(mergeClasses("text-base", size)).toBe(size);
  });
});

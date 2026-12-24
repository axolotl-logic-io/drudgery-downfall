import { describe, expect, test } from "vitest";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const STYLES = Object.values(
  import.meta.glob<string>("/src/**/*.css", {
    eager: true,
    import: "default",
    query: "?raw",
  }),
).join("\n");

// Each group of theme tokens, the utility that takes one, and a class that the
// utility replaces. Background sizes aren't here: Tailwind makes no utility for
// them, and the helper knows any bg-size-(--name).
const TOKEN_GROUPS = [
  { group: "animate", utility: "animate", replaced: "animate-none" },
  { group: "aspect", utility: "aspect", replaced: "aspect-square" },
  { group: "background-image", utility: "bg", replaced: "bg-none" },
  { group: "border-width", utility: "border", replaced: "border-2" },
  { group: "container", utility: "max-w", replaced: "max-w-full" },
  {
    group: "grid-template-columns",
    utility: "grid-cols",
    replaced: "grid-cols-1",
  },
  {
    group: "inset-shadow",
    utility: "inset-shadow",
    replaced: "inset-shadow-none",
  },
  { group: "leading", utility: "leading", replaced: "leading-none" },
  { group: "radius", utility: "rounded", replaced: "rounded-none" },
  { group: "shadow", utility: "shadow", replaced: "shadow-none" },
  { group: "spacing", utility: "p", replaced: "p-0" },
  { group: "text", utility: "text", replaced: "text-base" },
  { group: "tracking", utility: "tracking", replaced: "tracking-normal" },
  {
    group: "translate",
    utility: "translate-x",
    replaced: "translate-x-0",
  },
  {
    group: "transition-property",
    utility: "transition",
    replaced: "transition-none",
  },
].map(({ group, utility, replaced }) => ({
  replaced,
  classes: Array.from(
    STYLES.matchAll(
      new RegExp(`^\\s*--${group}-(?<name>\\w+(?:-\\w+)*):`, "gmu"),
    ),
    ({ groups: { name = "" } = {} }) => `${utility}-${name}`,
  ),
}));

describe("class merging", () => {
  test("caller utilities replace conflicting theme utilities", () => {
    expect(
      mergeClasses(
        "rounded-box p-3.5 text-section-heading text-foreground shadow-control",
        "rounded-none p-0 text-sm shadow-raised",
      ),
    ).toBe("text-foreground rounded-none p-0 text-sm shadow-raised");
  });

  // Without tokens, the test after this one would have no cases.
  test("the stylesheets define theme tokens", () => {
    expect(TOKEN_GROUPS.flatMap(({ classes }) => classes)).not.toStrictEqual(
      [],
    );
  });

  test.for(
    TOKEN_GROUPS.flatMap(({ classes, replaced }) =>
      classes.map((token) => ({ token, replaced })),
    ),
  )("$token replaces $replaced", ({ token, replaced }) => {
    expect(mergeClasses(replaced, token)).toBe(token);
  });

  test("a border width keeps the border color", () => {
    const classes = "border-medallion border-line";
    expect(mergeClasses(classes)).toBe(classes);
  });

  test("a background image keeps the background color and size", () => {
    const classes =
      "bg-field bg-size-(--background-size-switch-knob) bg-switch-knob";
    expect(mergeClasses(classes)).toBe(classes);
  });
});

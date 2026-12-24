// Checks the contrast of the theme's colour tokens, as the browser computes
// them. The set of tokens comes from the source stylesheets.

import { blend, wcagContrast } from "culori";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { colorTokens } from "#tests/runners/vitest/browser/shared/theme-stylesheets-test-kit.ts";

interface Pair {
  // The token in front: text, an icon, a border or the focus outline.
  readonly front: string;
  // The token behind it.
  readonly back: string;
  readonly minimum: number;
}

// WCAG AA: body text, and large text or the boundary of a control.
const TEXT_CONTRAST = 4.5;
const BOUNDARY_CONTRAST = 3;

const TEXT_SURFACES = [
  "background",
  "surface",
  "field",
  "navigation-surface",
  "trail-surface",
  "sidebar-surface",
  "secondary-surface",
];
function pairs(
  front: string,
  backs: readonly string[],
  minimum: number,
): Pair[] {
  return backs.map((back) => ({ front, back, minimum }));
}

const PAIRS: readonly Pair[] = [
  ...pairs("foreground", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("muted", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("danger", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("experience-ink", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("health-ink", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("heal-ink", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("primary", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("action-ink", TEXT_SURFACES, TEXT_CONTRAST),
  ...pairs("on-primary", ["primary"], TEXT_CONTRAST),
  ...pairs("on-danger", ["danger"], TEXT_CONTRAST),
  ...pairs("on-accent", ["accent"], TEXT_CONTRAST),
  // The highlighted item of a menu stands out from the menu.
  ...pairs("accent", ["surface"], BOUNDARY_CONTRAST),
  ...pairs("line", TEXT_SURFACES, BOUNDARY_CONTRAST),
  ...pairs("focus", TEXT_SURFACES, BOUNDARY_CONTRAST),
  // Seals use gold text on header ink.
  ...pairs("header-gold", ["header-ink"], TEXT_CONTRAST),
  // A monster's art is a mask painted in monster-ink over its portrait, a
  // graphic rather than text, so it needs the boundary ratio at the glow
  // of the portrait and at its edge.
  ...pairs(
    "monster-ink",
    ["monster-portrait-glow", "monster-portrait-surface"],
    BOUNDARY_CONTRAST,
  ),
];

const THIS_FILE = "theme-contrast.test.tsx";
// The colour tokens: those the colour utilities read, and those that only other
// tokens and stylesheets read.
const COLOR_TOKENS: readonly string[] = [
  ...colorTokens(),
  "focus",
  "navigation-surface",
  "sidebar-surface",
  "on-danger",
  "shadow",
  "page-veil",
  "content-surface",
  "card-paper",
  "rubric",
  "monster-portrait-glow",
  "monster-portrait-surface",
];

let probe: HTMLElement;

// The colour --<token> shows, as the browser computes it.
function color(token: string): string {
  if (!COLOR_TOKENS.includes(token)) {
    throw new Error(
      `--${token} is missing from the colour tokens (${COLOR_TOKENS.join(", ")}). Update the pairs in ${THIS_FILE}.`,
    );
  }
  probe.style.backgroundColor = `var(--${token})`;
  return getComputedStyle(probe).backgroundColor;
}

describe("theme tokens", () => {
  beforeEach(() => {
    probe = document.createElement("div");
    document.body.append(probe);
  });

  afterEach(() => {
    probe.remove();
  });

  test("passes WCAG AA", () => {
    for (const { front, back, minimum } of PAIRS) {
      const ratio = wcagContrast(color(front), color(back));

      expect(ratio, `${front} on ${back}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  // The highlight is translucent, so what lies under it shows through.
  test("keeps words that a search matches readable", () => {
    for (const surface of TEXT_SURFACES) {
      const highlight = blend([color(surface), color("search-hit")]);
      const ratio = wcagContrast(color("foreground"), highlight);

      expect(ratio, `a match on ${surface}`).toBeGreaterThanOrEqual(
        TEXT_CONTRAST,
      );
    }
  });
});

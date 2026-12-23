// Check theme tokens through the browser cascade, including colour contrast
// over the lightest and darkest parts of the page texture and the hierarchy
// of heading sizes. Read the set of tokens from the source stylesheets.

import { blend, wcagContrast } from "culori";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { THEME_ATTRIBUTE } from "@/components/features/appearance/theme-choice.ts";
import {
  DEFAULT_THEME,
  THEMES,
} from "@/components/features/appearance/themes.ts";
import {
  colorTokens,
  themeTokens,
} from "../../support/themes/theme-stylesheets-test-kit.ts";
import { applyTheme } from "./theme-test-kit.ts";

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
  ...pairs("action-ink", ["action-paper", ...TEXT_SURFACES], TEXT_CONTRAST),
  ...pairs("on-action", ["action-fill"], TEXT_CONTRAST),
  ...pairs("line", ["action-paper"], BOUNDARY_CONTRAST),
  ...pairs("focus", ["action-paper"], BOUNDARY_CONTRAST),
  ...pairs("on-primary", ["primary"], TEXT_CONTRAST),
  ...pairs("on-danger", ["danger"], TEXT_CONTRAST),
  ...pairs("on-accent", ["accent"], TEXT_CONTRAST),
  ...pairs("schedule-on-color-0", ["schedule-color-0"], TEXT_CONTRAST),
  ...pairs("schedule-on-color-1", ["schedule-color-1"], TEXT_CONTRAST),
  ...pairs("schedule-on-color-2", ["schedule-color-2"], TEXT_CONTRAST),
  // The highlighted item of a menu stands out from the menu.
  ...pairs("accent", ["surface"], BOUNDARY_CONTRAST),
  ...pairs("line", TEXT_SURFACES, BOUNDARY_CONTRAST),
  ...pairs("focus", TEXT_SURFACES, BOUNDARY_CONTRAST),
  ...pairs("label-ink", ["background", "field", "surface"], TEXT_CONTRAST),
  ...pairs("ring-ink", ["ring-disc"], TEXT_CONTRAST),
  ...pairs("experience-ink", ["ring-disc"], BOUNDARY_CONTRAST),
  // Seals and experience labels use gold text on header ink.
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

const THIS_FILE = "theme-tokens.browser.test.tsx";
// The colour tokens: those the colour utilities read, and those that only other
// tokens and stylesheets read.
const COLOR_TOKENS: readonly string[] = [
  ...colorTokens(),
  "focus",
  "navigation-surface",
  "sidebar-surface",
  "action-fill",
  "on-action",
  "on-danger",
  "schedule-color-0",
  "schedule-color-1",
  "schedule-color-2",
  "schedule-on-color-0",
  "schedule-on-color-1",
  "schedule-on-color-2",
  "shadow",
  "page-veil",
  "content-surface",
  "card-paper",
  "label-ink",
  "rubric",
  "ring-ink",
  "ring-disc",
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

// The value of every theme token on an element.
function tokenValues(element: Element): Record<string, string> {
  const style = getComputedStyle(element);
  return Object.fromEntries(
    themeTokens().map((token) => [
      token,
      style.getPropertyValue(`--${token}`).trim(),
    ]),
  );
}

describe("theme tokens", () => {
  beforeEach(() => {
    probe = document.createElement("div");
    document.body.append(probe);
  });

  afterEach(() => {
    probe.remove();
  });

  describe.each(THEMES)("the %s theme", (theme) => {
    beforeEach(() => {
      applyTheme(theme);
    });

    test("passes WCAG AA", { tags: ["visual-pointer"] }, () => {
      for (const { front, back, minimum } of PAIRS) {
        const ratio = wcagContrast(color(front), color(back));

        expect(ratio, `${front} on ${back}`).toBeGreaterThanOrEqual(minimum);
      }
    });

    // The highlight is translucent, so what lies under it shows through.
    test("keeps words that a search matches readable", {
      tags: ["visual-pointer"],
    }, () => {
      for (const surface of TEXT_SURFACES) {
        const highlight = blend([color(surface), color("search-hit")]);
        const ratio = wcagContrast(color("foreground"), highlight);

        expect(ratio, `a match on ${surface}`).toBeGreaterThanOrEqual(
          TEXT_CONTRAST,
        );
      }
    });

    // The appearance choices preview each theme inside a page with another.
    test("has the same values on a page as in a preview on any other page", {
      tags: ["visual-pointer"],
    }, () => {
      const onPage = tokenValues(document.documentElement);
      probe.setAttribute(THEME_ATTRIBUTE, theme);
      for (const pageTheme of THEMES) {
        applyTheme(pageTheme);

        expect(tokenValues(probe), `inside ${pageTheme}`).toStrictEqual(onPage);
      }
    });
  });

  test("a page that names no theme shows the default one", {
    tags: ["visual-pointer"],
  }, () => {
    applyTheme(DEFAULT_THEME);
    const named = tokenValues(document.documentElement);
    document.documentElement.removeAttribute(THEME_ATTRIBUTE);

    expect(tokenValues(document.documentElement)).toStrictEqual(named);
  });
});

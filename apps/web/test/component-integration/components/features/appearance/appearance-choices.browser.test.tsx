// Choosing a theme applies it immediately.

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { commands, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import {
  DEFAULT_THEME_ATTRIBUTES,
  THEME_ATTRIBUTE,
} from "@/components/features/appearance/theme-choice.ts";
import { THEMES, type Theme } from "@/components/features/appearance/themes.ts";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { swatchLabel } from "../../../../support/parts/appearance/browser.ts";
import { sitePanel } from "../../../../support/parts/site-panel/browser.ts";
import { setViewport as resize } from "../../../../support/stable/browser.ts";
import { requireTestCondition } from "../../../../support/test-condition.ts";
import { installThemeFonts } from "../../../themes/theme-fonts-test-kit.ts";

// The colour tokens that tell the themes apart.
const PALETTE_TOKENS = ["background", "surface", "foreground", "primary"];

const VITEST_VIEWPORT = { width: 414, height: 896 } as const;

// The sign-in page's frame, under the header's site panel, as a signed-out
// visitor first meets them.
async function renderSignInPage(): Promise<void> {
  await render(
    <>
      <SitePanel links={null} />
      <SignInPanel intro={SITE_COPY.name}>{null}</SignInPanel>
    </>,
  );
}

// The page's palette: the colours its main tokens show.
function palette(): string {
  const style = getComputedStyle(document.documentElement);
  return PALETTE_TOKENS.map((token) =>
    style.getPropertyValue(`--${token}`).trim(),
  ).join(" ");
}

// Which theme's palette the page shows, found by showing each one in
// turn through the real cascade and comparing; "unclear" if none or more than
// one matches.
function appliedColors(): Theme | "unclear" {
  const root = document.documentElement;
  const applied = palette();
  const chosen = root.getAttribute(THEME_ATTRIBUTE);
  const matches = THEMES.filter((candidate) => {
    root.setAttribute(THEME_ATTRIBUTE, candidate);
    return palette() === applied;
  });
  if (chosen === null) {
    root.removeAttribute(THEME_ATTRIBUTE);
  } else {
    root.setAttribute(THEME_ATTRIBUTE, chosen);
  }
  const [theme] = matches;
  if (matches.length !== 1 || theme === undefined) {
    return "unclear";
  }
  return theme;
}

describe("appearance choices", () => {
  beforeAll(async () => {
    await commands.serveAppearancePreference();
    installThemeFonts();
  });

  beforeEach(async () => {
    for (const [name, value] of Object.entries(DEFAULT_THEME_ATTRIBUTES)) {
      document.documentElement.setAttribute(name, value);
    }
    await renderSignInPage();
  });

  afterEach(async () => {
    try {
      if ("cookieStore" in globalThis) {
        await globalThis.cookieStore.delete("theme");
      }
    } finally {
      await commands.emulateColorScheme("light");
      await commands.emulateForcedColors("none");
      await resize(VITEST_VIEWPORT);
    }
  });

  describe("the theme swatches", () => {
    test("choosing Espresso Leather applies it at once", async () => {
      expect.hasAssertions();

      await sitePanel.open();
      await sitePanel.choose(
        THEME_COPY.label,
        THEME_COPY.themes["espresso-leather"],
      );
      await sitePanel.close();

      expect(sitePanel.appliedTheme()).toBe("espresso-leather");
      expect(appliedColors()).toBe("espresso-leather");
    });

    test("arrow keys choose the next swatch with visible focus", {
      tags: ["keyboard-focus"],
    }, async () => {
      await sitePanel.open();
      const first = sitePanel
        .choice(THEME_COPY.label, THEME_COPY.themes["ivory-vellum"])
        .element();
      requireTestCondition(
        first instanceof HTMLInputElement,
        "The swatch has no native radio",
      );
      await userEvent.keyboard("{Shift}");
      first.focus();
      await userEvent.keyboard("{ArrowRight}");

      await expect
        .element(
          sitePanel.choice(THEME_COPY.label, THEME_COPY.themes["soot-brass"]),
        )
        .toBeChecked();
      expect(sitePanel.appliedTheme()).toBe("soot-brass");

      const label = swatchLabel(document.activeElement);

      await expect
        .poll(() => getComputedStyle(label).outlineStyle)
        .toBe("solid");
    });

    // Forced colours replace every border colour, so the chosen swatch needs
    // a system colour of its own.
    test("the chosen swatch stands out in forced colours", {
      tags: ["visual-pointer"],
    }, async () => {
      await commands.emulateForcedColors("active");
      await sitePanel.open();
      const [chosen, other] = (["ivory-vellum", "soot-brass"] as const).map(
        (theme) =>
          getComputedStyle(
            swatchLabel(
              sitePanel
                .choice(THEME_COPY.label, THEME_COPY.themes[theme])
                .element(),
            ),
          ),
      );

      expect(chosen?.backgroundColor).not.toBe(other?.backgroundColor);
    });
  });
});

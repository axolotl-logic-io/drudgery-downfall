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
import { swatchLabel } from "#tests/runners/vitest/browser/shared/parts/appearance/browser.ts";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { setViewport as resize } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { installThemeFonts } from "#tests/runners/vitest/browser/shared/theme-fonts-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import {
  applyThemeOverride,
  DEFAULT_THEME_ATTRIBUTES,
  THEME_ATTRIBUTE,
} from "@/components/features/appearance/theme-choice.ts";
import { THEMES, type Theme } from "@/components/features/appearance/themes.ts";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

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

// Every custom property the page's root has, by name.
function themeValues(): ReadonlyMap<string, string> {
  const styles = document.documentElement.computedStyleMap();
  return new Map(
    [...styles]
      .filter(([name]) => name.startsWith("--"))
      .map(([name, values]) => [name, [...values].join(" ")]),
  );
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

  describe("with no saved theme", () => {
    beforeEach(() => {
      document.documentElement.removeAttribute(THEME_ATTRIBUTE);
    });

    test("the page and the picker follow the device as it changes", async () => {
      await sitePanel.open();
      await commands.emulateColorScheme("dark");

      await expect
        .element(sitePanel.choice(THEME_COPY.label, THEME_COPY.themes.dark))
        .toBeChecked();
      expect(appliedColors()).toBe("dark");

      await commands.emulateColorScheme("light");

      await expect
        .element(sitePanel.choice(THEME_COPY.label, THEME_COPY.themes.light))
        .toBeChecked();
      expect(appliedColors()).toBe("light");
    });

    test("a chosen theme stays when the device changes", async () => {
      expect.hasAssertions();

      await commands.emulateColorScheme("dark");
      await sitePanel.open();
      await sitePanel.choose(THEME_COPY.label, THEME_COPY.themes.light);
      await commands.emulateColorScheme("light");
      await commands.emulateColorScheme("dark");

      expect(appliedColors()).toBe("light");
    });

    test("leaving a Timer link goes back to following the device", async () => {
      await commands.emulateColorScheme("dark");
      applyThemeOverride("light");

      expect(appliedColors()).toBe("light");

      applyThemeOverride(undefined);

      expect(sitePanel.appliedTheme()).toBeNull();
      expect(appliedColors()).toBe("dark");
    });

    test.for(THEMES)(
      "a %s device shows every value of that theme",
      async (theme) => {
        await commands.emulateColorScheme(theme);
        const root = document.documentElement;
        const followed = themeValues();
        root.setAttribute(THEME_ATTRIBUTE, theme);

        expect([...followed.keys()]).toStrictEqual(
          expect.arrayContaining([
            "--background",
            "--action-fill",
            "--page-decoration",
          ]),
        );
        expect(followed).toStrictEqual(themeValues());
      },
    );
  });

  describe("the theme swatches", () => {
    test("choosing Dark applies it at once and saves it", async () => {
      await sitePanel.open();
      await sitePanel.choose(THEME_COPY.label, THEME_COPY.themes.dark);
      await sitePanel.close();

      expect(sitePanel.appliedTheme()).toBe("dark");
      expect(appliedColors()).toBe("dark");
      await expect
        .poll(() => document.cookie.split("; "))
        .toContain("theme=dark");

      await sitePanel.open();

      await expect
        .element(sitePanel.choice(THEME_COPY.label, THEME_COPY.themes.dark))
        .toBeChecked();
    });

    test("arrow keys choose the next swatch with visible focus", async () => {
      await sitePanel.open();
      const first = sitePanel
        .choice(THEME_COPY.label, THEME_COPY.themes.light)
        .element();
      requireTestCondition(
        first instanceof HTMLInputElement,
        "The swatch has no native radio",
      );
      await userEvent.keyboard("{Shift}");
      first.focus();
      await userEvent.keyboard("{ArrowRight}");

      await expect
        .element(sitePanel.choice(THEME_COPY.label, THEME_COPY.themes.dark))
        .toBeChecked();
      expect(sitePanel.appliedTheme()).toBe("dark");

      const label = swatchLabel(document.activeElement);

      await expect
        .poll(() => getComputedStyle(label).outlineStyle)
        .toBe("solid");
    });

    // Forced colours replace every border colour, so the chosen swatch needs
    // a system colour of its own.
    test("the chosen swatch stands out in forced colours", async () => {
      await commands.emulateForcedColors("active");
      await sitePanel.open();
      const [chosen, other] = (["light", "dark"] as const).map((theme) =>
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

import { expect, test } from "vitest";
import { THEMES } from "@/components/features/appearance/themes.ts";
import { BROWSER_BAR_COLORS } from "@/components/features/site/browser-bar-colors.ts";
import { themeBackground } from "../../support/themes/theme-stylesheets-test-kit.ts";

test.for(THEMES)(
  "the browser bar's %s colour is the theme's background",
  (theme) => {
    expect(BROWSER_BAR_COLORS[theme].replaceAll(",", "")).toBe(
      themeBackground(theme),
    );
  },
);

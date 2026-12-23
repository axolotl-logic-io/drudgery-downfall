import type { Theme } from "@/components/features/appearance/themes.ts";

// Each theme's page background (src/components/features/appearance/light.css
// and dark.css), as rgb() because not every browser reads oklch() in a
// theme-color meta tag. browser-bar-colors.test.ts checks they match.
const BROWSER_BAR_COLORS: Readonly<Record<Theme, string>> = {
  light: "rgb(246, 229, 194)",
  dark: "rgb(33, 23, 26)",
};

export { BROWSER_BAR_COLORS };

// The site's themes. Each theme stylesheet sets its palette and overrides
// shared and feature defaults where its appearance differs.

// In the order Settings offers them.
const THEMES = ["light", "dark"] as const;

type Theme = (typeof THEMES)[number];

// The theme shown where the device's light or dark setting isn't known, such as
// on the server.
const DEFAULT_THEME: Theme = THEMES[0];

// Cookies and Timer links saved before the themes became light and dark still
// hold these names.
const FORMER_THEMES: ReadonlyMap<unknown, Theme> = new Map([
  ["ivory-vellum", "light"],
  ["soot-brass", "dark"],
  ["espresso-leather", "dark"],
]);

// The theme a cookie or link names, or undefined for an unknown one.
function findTheme(raw: unknown): Theme | undefined {
  return THEMES.find((theme) => theme === raw) ?? FORMER_THEMES.get(raw);
}

export type { Theme };
export { DEFAULT_THEME, findTheme, THEMES };

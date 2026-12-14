// The site's themes. Each theme sets the token contract's values
// (contract.css documents each token) in src/themes/<theme>.css. Components
// style themselves with the contract's utilities only, so every theme
// restyles all of them.

// In the order Settings offers them. The first is the default.
const THEMES = ["ivory-vellum", "soot-brass", "espresso-leather"] as const;

type Theme = (typeof THEMES)[number];

const DEFAULT_THEME: Theme = THEMES[0];

// Names saved before each theme had its own name: the cookie was
// "parchment.<mode>", and a Timer link's ?theme= named the mode.
const RETIRED_PREFIX = "parchment.";
const RETIRED_NAMES: ReadonlyMap<string, Theme> = new Map<string, Theme>([
  ["light", "ivory-vellum"],
  ["dark", "espresso-leather"],
]);

// The theme a cookie or link names, or undefined for an unknown one.
function findTheme(raw: unknown): Theme | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  let name = raw;
  if (name.startsWith(RETIRED_PREFIX)) {
    name = name.slice(RETIRED_PREFIX.length);
  }
  return THEMES.find((theme) => theme === name) ?? RETIRED_NAMES.get(name);
}

export type { Theme };
export { DEFAULT_THEME, findTheme, THEMES };

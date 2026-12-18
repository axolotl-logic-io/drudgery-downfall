// The site's themes. Each theme sets the token contract's values
// (contract.css documents each token) in src/shared/presentation/themes/<theme>.css. Components
// style themselves with the contract's utilities only, so every theme
// restyles all of them.

// In the order Settings offers them. The first is the default.
const THEMES = ["ivory-vellum", "soot-brass", "espresso-leather"] as const;

type Theme = (typeof THEMES)[number];

type TimerFaceKind = "hourglass" | "dial";

const THEME_TIMER_FACES: Readonly<Record<Theme, TimerFaceKind>> = {
  "ivory-vellum": "hourglass",
  "soot-brass": "dial",
  "espresso-leather": "dial",
};

const DEFAULT_THEME: Theme = THEMES[0];

// The theme a cookie or link names, or undefined for an unknown one.
function findTheme(raw: unknown): Theme | undefined {
  return THEMES.find((theme) => theme === raw);
}

export type { Theme, TimerFaceKind };
export { DEFAULT_THEME, findTheme, THEME_TIMER_FACES, THEMES };

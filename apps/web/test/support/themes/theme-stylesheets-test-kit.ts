/// <reference types="vite/client" />
// For the theme module's tests: what its stylesheets declare, read from the CSS
// itself. Each theme's values are in
// src/components/features/appearance/<theme>.css, and themes.css imports every
// stylesheet there. The values each theme shows are read in the browser,
// through the real cascade (theme-tokens.browser.test.tsx). Vitest loads the
// CSS (vitest.config.mts lets it through); the app never imports this file.

const STYLESHEETS = import.meta.glob<string>("./*.css", {
  base: "/src/components/features/appearance",
  query: "?raw",
  import: "default",
  eager: true,
});

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const DECLARATION = /--(?<name>[\w-]+):\s*(?<value>[^;]+);/gu;
const READ = /var\(--(?<name>[\w-]+)/gu;
const IMPORT =
  /@import\s+"\.\/(?<name>[\w.-]+)\.css"\s+layer\((?<layer>[\w-]+)\);/gu;
// A colour utility's theme variable, such as `--color-surface: var(--surface)`.
const COLOR_UTILITY = /^color-[\w-]+$/u;
// A block of names for Tailwind's utilities, up to its closing brace at the
// start of a line.
const UTILITY_NAMES = /^@theme[\s\S]*?^\}/gmu;
const IMAGE = /url\("(?<path>\/[^"]+)"\)/gu;
const TOKEN_READ = /^var\(--(?<token>[\w-]+)\)$/u;

// The name of every stylesheet in src/components/features/appearance, without
// ".css", such as "themes" or "light".
const THEME_STYLESHEET_NAMES: readonly string[] = Object.keys(STYLESHEETS).map(
  (path) => path.slice("./".length, -".css".length),
);

// src/components/features/appearance/<name>.css without its comments, or "" if
// there is none.
function themeStylesheet(name: string): string {
  const { [`./${name}.css`]: css = "" } = STYLESHEETS;
  return css.replace(COMMENT, "");
}

// Every custom property `css` sets, by name without "--", to its value (the
// last one, if it sets it more than once).
function customProperties(css: string): ReadonlyMap<string, string> {
  return new Map(
    [...css.matchAll(DECLARATION)].map(
      ({ groups: { name = "", value = "" } = {} }) => [name, value.trim()],
    ),
  );
}

// Every custom property `css` reads with var(), by name without "--".
function customPropertyReads(css: string): ReadonlySet<string> {
  return new Set(
    [...css.matchAll(READ)].map(({ groups: { name = "" } = {} }) => name),
  );
}

// The stylesheets themes.css imports, by name, to the layer of each.
function themeImports(): ReadonlyMap<string, string> {
  return new Map(
    [...themeStylesheet("themes").matchAll(IMPORT)].map(
      ({ groups: { name = "", layer = "" } = {} }) => [name, layer],
    ),
  );
}

// The path of every image file the theme stylesheets show, such as
// "/textures/parchment.webp".
function themeImages(): ReadonlySet<string> {
  return new Set(
    THEME_STYLESHEET_NAMES.flatMap((name) =>
      [...themeStylesheet(name).matchAll(IMAGE)].map(
        ({ groups: { path = "" } = {} }) => path,
      ),
    ),
  );
}

// The shared colour utilities, such as "color-surface", to the value
// each one shows, such as "var(--surface)".
function colorUtilities(): ReadonlyMap<string, string> {
  return new Map(
    [...customProperties(themeStylesheet("themes"))].filter(([name]) =>
      COLOR_UTILITY.test(name),
    ),
  );
}

const FEATURE_STYLES = Object.values(
  import.meta.glob<string>(
    [
      "/src/components/features/fights/fight-layout.css",
      "/src/components/features/timer/timer-layout.css",
    ],
    { query: "?raw", import: "default", eager: true },
  ),
)
  .join("\n")
  .replace(COMMENT, "");

// The tokens shared and feature colour utilities read, such as "surface".
function colorTokens(): readonly string[] {
  const properties = customProperties(FEATURE_STYLES);
  const featureColors = [...properties].filter(([name]) =>
    COLOR_UTILITY.test(name),
  );
  const values = [
    ...colorUtilities().values(),
    ...featureColors.map(([, value]) => value),
  ];
  return [
    ...new Set(
      values.flatMap((value) => {
        const { groups: { token = "" } = {} } = TOKEN_READ.exec(value) ?? {};
        if (token === "") {
          return [];
        }
        return [token];
      }),
    ),
  ];
}

// The custom properties a theme reads, by name without "--", such as the
// typeface variables its fonts name, including defaults.
function themeReads(theme: string): ReadonlySet<string> {
  return customPropertyReads(
    themeStylesheet("themes") + FEATURE_STYLES + themeStylesheet(theme),
  );
}

// Every token that the themes and their defaults set, by name without "--". The
// names in a @theme block only build utilities, so they are not tokens.
function themeTokens(): readonly string[] {
  const css = THEME_STYLESHEET_NAMES.map(themeStylesheet).join("\n");
  return [
    ...customProperties(
      `${css}\n${FEATURE_STYLES}`.replace(UTILITY_NAMES, ""),
    ).keys(),
  ];
}

// The page background a theme's stylesheet sets, such as "rgb(33 23 26)".
function themeBackground(theme: string): string | undefined {
  return customProperties(themeStylesheet(theme)).get("background");
}

export {
  colorTokens,
  THEME_STYLESHEET_NAMES,
  themeBackground,
  themeImages,
  themeImports,
  themeReads,
  themeTokens,
};

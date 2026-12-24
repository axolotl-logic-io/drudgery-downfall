/// <reference types="vite/client" />
// For theme-contrast.test.tsx: the colour tokens that the stylesheets give
// Tailwind, read from the CSS itself. Vitest loads the CSS (vitest.config.mts
// lets it through); the app never imports this file.

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const DECLARATION = /--(?<name>[\w-]+):\s*(?<value>[^;]+);/gu;
// A colour utility's theme variable, such as `--color-surface: var(--surface)`.
const COLOR_UTILITY = /^color-[\w-]+$/u;
const TOKEN_READ = /^var\(--(?<token>[\w-]+)\)$/u;

// Every custom property `css` sets, by name without "--", to its value (the
// last one, if it sets it more than once).
function customProperties(css: string): ReadonlyMap<string, string> {
  return new Map(
    [...css.matchAll(DECLARATION)].map(
      ({ groups: { name = "", value = "" } = {} }) => [name, value.trim()],
    ),
  );
}

const STYLES = Object.values(
  import.meta.glob<string>(
    [
      "/src/components/features/appearance/theme.css",
      "/src/components/features/fights/fight-layout.css",
      "/src/components/features/timer/timer-layout.css",
    ],
    { query: "?raw", import: "default", eager: true },
  ),
)
  .join("\n")
  .replace(COMMENT, "");

// The tokens that the colour utilities read, such as "surface".
function colorTokens(): readonly string[] {
  const tokens = [...customProperties(STYLES)].flatMap(([name, value]) => {
    const { groups: { token = "" } = {} } = TOKEN_READ.exec(value) ?? {};
    if (!COLOR_UTILITY.test(name) || token === "") {
      return [];
    }
    return [token];
  });
  return [...new Set(tokens)];
}

export { colorTokens };

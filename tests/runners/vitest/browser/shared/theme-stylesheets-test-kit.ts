/// <reference types="vite/client" />

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const DECLARATION = /--(?<name>[\w-]+):\s*(?<value>[^;]+);/gu;
const COLOR_UTILITY = /^color-[\w-]+$/u;
const TOKEN_READ = /^var\(--(?<token>[\w-]+)\)$/u;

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

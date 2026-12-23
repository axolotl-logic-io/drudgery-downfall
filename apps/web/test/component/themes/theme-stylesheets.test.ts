/// <reference types="vite/client" />
// Check the stylesheet wiring. Browser tests check how values resolve.

import { describe, expect, test } from "vitest";
import { THEMES } from "@/components/features/appearance/themes.ts";
import {
  THEME_STYLESHEET_NAMES,
  themeImages,
  themeImports,
} from "../../support/themes/theme-stylesheets-test-kit.ts";

const GLOBALS_CSS: string = Object.values(
  import.meta.glob<string>("/src/app/globals.css", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).join("");

describe("themes.css", () => {
  test("and globals.css load every stylesheet in the theme directory", () => {
    const imports = themeImports();

    expect(
      THEME_STYLESHEET_NAMES.filter(
        (name) =>
          !(
            imports.has(name) ||
            GLOBALS_CSS.includes(`/appearance/${name}.css"`)
          ),
      ),
      "stylesheets in the theme directory that nothing imports",
    ).toStrictEqual([]);
  });

  test("imports each theme, and only those, into the themes layer", () => {
    expect(
      [...themeImports()]
        .filter(([, layer]) => layer === "themes")
        .map(([name]) => name),
    ).toStrictEqual(THEMES);
  });
});

describe("theme images", () => {
  test("are the files in public/ornaments/ and public/textures/", () => {
    const files = Object.keys(
      import.meta.glob(["/public/ornaments/*", "/public/textures/*"], {
        query: "?url",
      }),
    ).map((path) => path.slice("/public".length));

    expect(files.length).toBeGreaterThan(0);
    // CSS shows nothing, and no error, for a file that isn't there.
    expect(themeImages()).toStrictEqual(new Set(files));
  });
});

describe("globals.css", () => {
  test("names no specific themes", () => {
    expect(GLOBALS_CSS.length).toBeGreaterThan(0);
    expect(
      THEMES.filter((theme) => GLOBALS_CSS.includes(`"${theme}"`)),
      "theme names hardcoded in globals.css",
    ).toStrictEqual([]);
  });
});

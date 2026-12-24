/// <reference types="vite/client" />
import { describe, expect, test } from "vitest";

// Every source file and stylesheet in src/ and test/ but this one, which names
// what it looks for, and the Playwright specs in test/system/: by path,
// relative to src/server/shared/db/ and test/component-integration/db/; each
// test level mirrors src/'s folders, so no two paths clash.
const SOURCES: Readonly<Record<string, string>> = {
  ...import.meta.glob<string>("../../../**/*.{ts,tsx,css}", {
    base: "/src/server/shared/db",
    query: "?raw",
    import: "default",
    eager: true,
  }),
  ...import.meta.glob<string>(
    ["../../**/*.{ts,tsx}", "!../../system/**", "!./lint-suppressions.test.ts"],
    {
      base: "/test/component-integration/db",
      query: "?raw",
      import: "default",
      eager: true,
    },
  ),
};

const PARAGRAPH_FIELD =
  "../../../components/features/essays/paragraph-field.tsx";
const MULTILINE_EDITING_HOST =
  /<div\s[^>]*role="textbox"[^>]*aria-multiline="true"[^>]*contentEditable=\{/u;
// A stylesheet's comment ends on the same line, which a reason leaves out.
const SUPPRESSION =
  /biome-ignore\s+(?<rule>\S+):\s*(?<reason>.*?)\s*(?:\*\/\s*)?$/gmu;

interface Suppression {
  readonly path: string;
  readonly rule: string;
  readonly reason: string;
}

const GLOBAL_STYLES = "../../../app/globals.css";
const BUTTON_STYLES = "../../../components/base/buttons.css";
const LAYERS = "lint/nursery/useLayeredStyles";
const UNUSED = "lint/nursery/noUnusedClasses";
const UTILITIES =
  "Tailwind registers custom utilities at the top level and emits them in the utilities layer.";
const CLASS_MAP =
  "Shared button appearance supplies this class through its class map.";

// Biome reads a stylesheet on its own, so it sees neither the layer an
// imported file declares nor a class that a component applies by name.
const STYLE_SUPPRESSIONS: readonly Suppression[] = [
  {
    path: GLOBAL_STYLES,
    rule: LAYERS,
    reason: "Tailwind registers custom variants at the top level.",
  },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  {
    path: GLOBAL_STYLES,
    rule: LAYERS,
    reason: "Schedule colors declare their own base layer.",
  },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  { path: GLOBAL_STYLES, rule: LAYERS, reason: UTILITIES },
  {
    path: GLOBAL_STYLES,
    rule: LAYERS,
    reason: "Essay styles declare their own components layer.",
  },
  {
    path: GLOBAL_STYLES,
    rule: LAYERS,
    reason: "Combobox styles declare their own base layer.",
  },
  { path: BUTTON_STYLES, rule: UNUSED, reason: CLASS_MAP },
  { path: BUTTON_STYLES, rule: UNUSED, reason: CLASS_MAP },
  { path: BUTTON_STYLES, rule: UNUSED, reason: CLASS_MAP },
  { path: BUTTON_STYLES, rule: UNUSED, reason: CLASS_MAP },
];

function isStyles({ path }: Suppression): boolean {
  return path.endsWith(".css");
}

function suppressions(): Suppression[] {
  return Object.entries(SOURCES).flatMap(([path, source]) =>
    [...source.matchAll(SUPPRESSION)].map((match) => {
      const { rule = "", reason = "" } = match.groups ?? {};
      return { path, rule, reason };
    }),
  );
}

// A composite key uses the { columns } overload.
describe("lint suppressions", () => {
  test("no source declares a key with drizzle's PrimaryKeyBuilder", () => {
    expect(
      Object.keys(SOURCES).filter((path) =>
        SOURCES[path]?.includes("PrimaryKeyBuilder"),
      ),
    ).toStrictEqual([]);
  });

  test("stylesheets suppress only the documented false positives", () => {
    expect(suppressions().filter(isStyles)).toStrictEqual(STYLE_SUPPRESSIONS);
  });

  test("suppress only documented false positives", () => {
    expect(
      suppressions().filter((suppression) => {
        const { path, rule, reason } = suppression;
        if (isStyles(suppression)) {
          return false;
        }
        // A textarea cannot hold the Essay's inline citation buttons. The
        // editing host needs the explicit role to expose a multiline textbox.
        const { [PARAGRAPH_FIELD]: paragraphField = "" } = SOURCES;
        return !(
          path === PARAGRAPH_FIELD &&
          rule === "lint/a11y/useSemanticElements" &&
          reason ===
            "The multiline editing host contains interactive inline citations." &&
          MULTILINE_EDITING_HOST.test(paragraphField)
        );
      }),
    ).toStrictEqual([]);
  });
});

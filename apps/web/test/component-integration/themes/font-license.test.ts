/// <reference types="vite/client" />
// The fonts' license lets the site serve them only with their copyright
// notices and the license text, which are in the notice that Credits links to.
import { describe, expect, test } from "vitest";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";

const FONT_FILES: readonly string[] = Object.keys(
  import.meta.glob("/src/components/features/appearance/fonts/*/*.woff2", {
    query: "?url",
    import: "default",
  }),
).map((path) => path.slice(path.lastIndexOf("/") + 1));
const LICENSES: Readonly<Record<string, string>> = import.meta.glob<string>(
  "/src/components/features/appearance/fonts/*/OFL.txt",
  { query: "?raw", import: "default", eager: true },
);
const NOTICE: string = Object.values(
  import.meta.glob<string>("/public/licenses/fonts.txt", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).join("");

// A family's name, then its first copyright line.
const COPYRIGHT_ENTRY = /^\n[^\n]+\n\n {2}Copyright /u;

// The license without its first line, the family's copyright notice.
function licenseText(license: string): string {
  return license.slice(license.indexOf("\n") + 1).trim();
}

describe("the font license notice", () => {
  test("names every font file the site serves", () => {
    expect(FONT_FILES).not.toStrictEqual([]);
    expect(
      FONT_FILES.filter((file) => !NOTICE.includes(`  ${file}\n`)),
    ).toStrictEqual([]);
  });

  test("holds the license text that each font came with", () => {
    expect(Object.keys(LICENSES)).toHaveLength(CREDITS_COPY.fonts.length);
    expect(
      Object.keys(LICENSES).filter((path) => {
        const { [path]: license = "" } = LICENSES;
        return !NOTICE.includes(licenseText(license));
      }),
    ).toStrictEqual([]);
  });

  test.each(CREDITS_COPY.fonts)("gives the copyright of $name", ({ name }) => {
    const notice = NOTICE.slice(NOTICE.indexOf(`\n${name}\n`));

    expect(NOTICE).toContain(`\n${name}\n`);
    expect(notice).toMatch(COPYRIGHT_ENTRY);
  });
});

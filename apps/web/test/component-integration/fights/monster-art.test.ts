/// <reference types="vite/client" />
// Every monster has a drawing in public/monsters/ that the licence notice
// Credits links to names, and a style rule that shows it, and every file
// there is a monster drawing.

import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { MONSTER_MASK } from "@/components/features/fights/monster-art-classes.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";

const FILES: readonly string[] = Object.keys(
  import.meta.glob("/public/monsters/*", { query: "?url", import: "default" }),
).map((path) => path.slice("/public".length));
const ART = import.meta.glob<string>("/public/monsters/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});
const LICENSE: string = Object.values(
  import.meta.glob<string>("/public/licenses/monster-art.txt", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).join("");
const DRAWINGS: readonly string[] = MONSTERS.map(
  ({ id }) => `/monsters/${id}.svg`,
);

describe("the monster drawings", () => {
  test("include every monster drawing in public/monsters/", () => {
    expect([...FILES].sort((a, b) => a.localeCompare(b))).toStrictEqual(
      [...DRAWINGS].sort((a, b) => a.localeCompare(b)),
    );
  });

  test.each(MONSTERS)("shows $name as a silhouette", async ({ id }) => {
    const { [`/public/monsters/${id}.svg`]: drawing } = ART;
    const { channels, isOpaque } = await sharp(Buffer.from(drawing ?? ""))
      .ensureAlpha()
      .stats();

    expect(channels.at(-1)?.max).toBeGreaterThan(0);
    expect(isOpaque).toBe(false);
  });

  test("are each named in the licence notice", () => {
    const unnamed = DRAWINGS.filter((file) => !LICENSE.includes(file));

    expect(unnamed).toStrictEqual([]);
    expect(LICENSE).toContain("https://creativecommons.org/licenses/by/3.0/");
  });

  test.each(MONSTERS)("shows $name using its registered mask", ({ id }) => {
    expect(MONSTER_MASK[id]).toBe(`mask-[url(/monsters/${id}.svg)]`);
  });
});

// What each address of a grimoire's page opens
// (src/components/features/grimoires/grimoire-destination.ts).
import { describe, expect, test } from "vitest";
import {
  type GrimoireDestination,
  grimoireDestination,
  type SearchParameters,
} from "@/components/features/grimoires/grimoire-destination.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";

const PASSAGE = PASSAGE_ID.parse("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10");
const PARAGRAPH = "9f0e2c44-1d2b-4e8a-a7c3-6b5d4e3f2a19";
const OVERVIEW: GrimoireDestination = {
  view: { section: "overview", citing: false },
  target: undefined,
  exporting: false,
  settingUpZotero: false,
};
const PASSAGE_PAGE: GrimoireDestination = {
  ...OVERVIEW,
  view: { section: PASSAGE, citing: false },
};
const EDITOR: GrimoireDestination = {
  ...PASSAGE_PAGE,
  view: { section: PASSAGE, citing: true },
};

describe("the destination of a grimoire's address", () => {
  test.each<[string, SearchParameters, unknown]>([
    ["no section", {}, OVERVIEW],
    ["an unknown section", { section: "nowhere" }, OVERVIEW],
    ["a repeated section", { section: [PASSAGE, PASSAGE] }, OVERVIEW],
    [
      "Members",
      { section: "members" },
      { ...OVERVIEW, view: { section: "members", citing: false } },
    ],
    [
      "Zotero setup",
      { section: "zotero" },
      { ...OVERVIEW, settingUpZotero: true },
    ],
    ["a passage", { section: PASSAGE }, PASSAGE_PAGE],
    [
      "a paragraph",
      { section: PASSAGE, paragraph: PARAGRAPH },
      { ...EDITOR, target: { id: PARAGRAPH } },
    ],
    [
      "a paragraph of an essay's export",
      { section: PASSAGE, paragraph: PARAGRAPH, export: "1" },
      { ...PASSAGE_PAGE, target: { id: PARAGRAPH }, exporting: true },
    ],
  ])("%s", (_: string, query: SearchParameters, expected: unknown) => {
    expect(grimoireDestination(query)).toStrictEqual(expected);
  });
});

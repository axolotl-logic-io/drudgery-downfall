import { describe, expect, test } from "vitest";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  type GoalDestination,
  goalDestination,
  movedAddress,
  type SearchParameters,
} from "@/web/features/goals/goal-destination.ts";

const GOAL = "0b7ad8a4-6f0c-4c53-8d5e-52f0f4c0a9b1";
const PASSAGE = PASSAGE_ID.parse("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10");
const PARAGRAPH = "9f0e2c44-1d2b-4e8a-a7c3-6b5d4e3f2a19";
const OVERVIEW: GoalDestination = {
  view: { section: "overview", citing: false },
  target: undefined,
  exporting: false,
  settingUpZotero: false,
};
const PASSAGE_PAGE: GoalDestination = {
  ...OVERVIEW,
  view: { section: PASSAGE, citing: false },
};
const EDITOR: GoalDestination = {
  ...PASSAGE_PAGE,
  view: { section: PASSAGE, citing: true },
};

describe("the destination of an address inside a goal", () => {
  test.for<[string, string | undefined, SearchParameters, unknown]>([
    ["the goal itself", undefined, {}, OVERVIEW],
    ["an unknown part", "nowhere", {}, undefined],
    ["Members", "members", {}, { ...OVERVIEW, view: { section: "members", citing: false } }],
    ["History", "history", {}, { ...OVERVIEW, view: { section: "history", citing: false } }],
    ["Zotero setup", undefined, { section: "zotero" }, { ...OVERVIEW, settingUpZotero: true }],
    ["a part or an item", PASSAGE, {}, PASSAGE_PAGE],
    ["a paragraph", PASSAGE, { paragraph: PARAGRAPH }, { ...EDITOR, target: { id: PARAGRAPH } }],
    [
      "a paragraph of an essay's export",
      PASSAGE,
      { paragraph: PARAGRAPH, export: "1" },
      { ...PASSAGE_PAGE, target: { id: PARAGRAPH }, exporting: true },
    ],
  ])("%s", ([, part, query, expected]) => {
    expect(goalDestination(part, query)).toStrictEqual(expected);
  });
});

describe("the new address of a part that was in the query", () => {
  test.for<[string, SearchParameters, string | undefined]>([
    ["no part", {}, undefined],
    ["Zotero setup", { section: "zotero" }, undefined],
    ["an unknown part", { section: "nowhere" }, undefined],
    ["a repeated part", { section: [PASSAGE, PASSAGE] }, undefined],
    ["Members", { section: "members" }, `/goals/${GOAL}/members`],
    ["History", { section: "history" }, `/goals/${GOAL}/history`],
    [
      "a part, with the rest of its query",
      { section: PASSAGE, paragraph: PARAGRAPH, export: "1" },
      `/goals/${GOAL}/${PASSAGE}?paragraph=${PARAGRAPH}&export=1`,
    ],
  ])("%s", ([, query, expected]) => {
    expect(movedAddress(GOAL, query)).toBe(expected);
  });

  test("nothing, for an address that is not a goal's", () => {
    expect(movedAddress("nowhere", { section: PASSAGE })).toBeUndefined();
  });
});

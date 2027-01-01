import preview from "#.storybook/preview.tsx";
import { passagePage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { LIFE, SOURCES, THESIS } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { ZOTERO_LIST } from "#storybook/shared/zotero.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const meta = preview.meta({
  component: GoalPage,
  decorators: [passagePage(SOURCES)],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: { kind: "zotero", passage: SOURCES, zotero: ZOTERO_LIST, moveGoals: [THESIS, LIFE] },
    zoteroOutcome: undefined,
  },
});

export const ZoteroList = meta.story();

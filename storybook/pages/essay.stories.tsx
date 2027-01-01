import preview from "#.storybook/preview.tsx";
import { CURRENT_ID, EXPORT, NOTES, OUTLINE, PARAGRAPH, TOOLS } from "#storybook/shared/essays.ts";
import { essayPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { CHAPTER_TWO } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import {
  type EssayShown,
  GoalPage,
  type GoalPageSection,
} from "@/web/features/goals/goal-page.tsx";

function essay(shown: EssayShown): GoalPageSection {
  return { kind: "essay", passage: CHAPTER_TWO, tools: TOOLS, notes: NOTES, shown };
}

const meta = preview.meta({
  component: GoalPage,
  decorators: [essayPage(CHAPTER_TWO)],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: essay({ kind: "outline", outline: OUTLINE }),
    zoteroOutcome: undefined,
  },
});

export const Outline = meta.story({});

export const EmptyOutline = meta.story({
  args: {
    section: essay({
      kind: "outline",
      outline: { ...OUTLINE, nodes: [], lastEdited: undefined },
    }),
  },
});

export const Paragraph = meta.story({
  args: { section: essay({ kind: "paragraph", target: { id: CURRENT_ID }, view: PARAGRAPH }) },
});

export const Export = meta.story({
  args: { section: essay({ kind: "export", essay: EXPORT }) },
});

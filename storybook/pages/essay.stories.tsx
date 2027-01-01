import preview from "#.storybook/preview.tsx";
import { CURRENT_ID, EXPORT, NOTES, OUTLINE, PARAGRAPH, TOOLS } from "#storybook/shared/essays.ts";
import { essayPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { CHAPTER_TWO } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { NODE_ID } from "@/domain/features/essays/outline.ts";
import {
  type EssayShown,
  GoalPage,
  type GoalPageSection,
} from "@/web/features/goals/goal-page.tsx";

const MISSING_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222799");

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

/** The address of a paragraph that isn't there shows the outline. */
export const MissingParagraph = meta.story({
  args: {
    section: essay({ kind: "missing-paragraph", target: { id: MISSING_ID }, outline: OUTLINE }),
  },
});

export const Export = meta.story({
  args: { section: essay({ kind: "export", essay: EXPORT }) },
});

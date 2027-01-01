import preview from "#.storybook/preview.tsx";
import { PARAGRAPH_SECTION } from "#storybook/shared/essays.ts";
import { essayPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { click, opensDialog, write } from "#storybook/shared/open-dialog.ts";
import { CHAPTER_TWO, THESIS } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const meta = preview.meta({
  component: GoalPage,
  decorators: [essayPage(CHAPTER_TWO)],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: PARAGRAPH_SECTION,
  },
});

export const MoveToSection = meta.story({
  play: opensDialog(t("essay.moveTo"), click("button", t("essay.moveTo"))),
});

export const Context = meta.story({
  play: opensDialog(t("essay.contextTitle"), click("button", t("essay.context"))),
});

export const Citation = meta.story({
  play: opensDialog(
    t("essay.citation"),
    click("button", t("essay.citationName", { text: "Shteir 112" })),
  ),
});

export const UnsavedChanges = meta.story({
  play: opensDialog(
    t("essay.unsaved"),
    write(t("essay.paragraphText"), " Collectors traded both."),
    click("link", THESIS.name),
  ),
});

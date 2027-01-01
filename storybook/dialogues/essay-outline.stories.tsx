import preview from "#.storybook/preview.tsx";
import { OUTLINE_SECTION } from "#storybook/shared/essays.ts";
import { essayPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { CHAPTER_TWO } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const SECTION_MENU = click("button", t("essay.actions", { node: "Herbarium Labeling Practices" }));

const meta = preview.meta({
  component: GoalPage,
  decorators: [essayPage(CHAPTER_TWO)],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: OUTLINE_SECTION,
  },
});

export const AddSection = meta.story({
  play: opensDialog(t("essay.addSection"), click("button", t("essay.section"))),
});

export const InsertSectionInside = meta.story({
  play: opensDialog(
    t("essay.addSection"),
    SECTION_MENU,
    click("menuitem", t("essay.insertSectionInside")),
  ),
});

export const RenameSection = meta.story({
  play: opensDialog(t("essay.rename"), SECTION_MENU, click("menuitem", t("essay.rename"))),
});

export const MoveToSection = meta.story({
  play: opensDialog(t("essay.moveTo"), SECTION_MENU, click("menuitem", t("essay.moveTo"))),
});

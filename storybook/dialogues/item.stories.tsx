import preview from "#.storybook/preview.tsx";
import { itemPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { itemSection } from "#storybook/shared/items.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { HABIT, HABITS, TASK, TASKS } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: itemSection(TASKS, TASK),
  },
});

export const EditSubgoal = meta.story({
  decorators: [itemPage(TASK)],
  play: opensDialog(t("taskWords.editTask"), click("button", t("itemPage.edit"))),
});

/** A repeatable subgoal has an aim, and can have set days. */
export const EditRepeatableSubgoal = meta.story({
  decorators: [itemPage(HABIT)],
  args: { section: itemSection(HABITS, HABIT) },
  play: opensDialog(t("habitWords.editTask"), click("button", t("itemPage.edit"))),
});

export const MoveSubgoal = meta.story({
  decorators: [itemPage(TASK)],
  play: opensDialog(t("taskWords.move.title"), click("button", t("itemPage.move"))),
});

/** The subgoal's number, its streak and its record go along. */
export const MoveRepeatableSubgoal = meta.story({
  decorators: [itemPage(HABIT)],
  args: { section: itemSection(HABITS, HABIT) },
  play: opensDialog(t("habitWords.move.title"), click("button", t("itemPage.move"))),
});

import preview from "#.storybook/preview.tsx";
import { overviewPage } from "#storybook/shared/goal-page.ts";
import { THESIS_CONTENTS, THESIS_GOAL } from "#storybook/shared/goals.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { HABIT, TASK, THESIS } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const TASK_MENU = click("button", t("passages.actions", { text: TASK.text }));

const meta = preview.meta({
  component: GoalPage,
  decorators: [overviewPage(THESIS_GOAL)],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: THESIS_CONTENTS,
  },
});

export const Edit = meta.story({
  play: opensDialog(t("taskWords.editTask"), TASK_MENU, click("menuitem", t("taskWords.editTask"))),
});

/** Says what happens to the subgoal that becomes repeatable. */
export const EditIntoRepeatable = meta.story({
  play: opensDialog(
    t("taskWords.editTask"),
    TASK_MENU,
    click("menuitem", t("taskWords.editTask")),
    click("radio", t("passages.kinds.habit")),
  ),
});

export const EditRepeatable = meta.story({
  play: opensDialog(
    t("habitWords.editTask"),
    click("button", t("passages.actions", { text: HABIT.text })),
    click("menuitem", t("habitWords.editTask")),
  ),
});

export const Split = meta.story({
  play: opensDialog(
    t("taskWords.split.title"),
    TASK_MENU,
    click("menuitem", t("taskWords.split.title")),
  ),
});

export const Move = meta.story({
  play: opensDialog(
    t("taskWords.move.title"),
    TASK_MENU,
    click("menuitem", t("taskWords.move.menu")),
  ),
});

export const MoveWithoutOtherGoals = meta.story({
  args: { section: { ...THESIS_CONTENTS, moveGoals: [THESIS] } },
  play: opensDialog(
    t("taskWords.move.title"),
    TASK_MENU,
    click("menuitem", t("taskWords.move.menu")),
  ),
});

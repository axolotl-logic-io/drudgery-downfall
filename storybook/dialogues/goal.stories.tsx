import preview from "#.storybook/preview.tsx";
import { overviewPage } from "#storybook/shared/goal-page.ts";
import { THESIS_CONTENTS, THESIS_GOAL } from "#storybook/shared/goals.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const ADD_TASK = click("button", t("taskWords.addTask"));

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

export const Settings = meta.story({
  play: opensDialog(t("goal.settings"), click("button", t("goal.settings"))),
});

export const AddWhy = meta.story({
  args: { goal: { ...THESIS_GOAL, motivation: undefined } },
  play: opensDialog(t("goalOverview.why.dialog"), click("button", t("goalOverview.why.add"))),
});

export const EditWhy = meta.story({
  play: opensDialog(t("goalOverview.why.dialog"), click("button", t("goalOverview.why.edit"))),
});

export const AddSubgoal = meta.story({ play: opensDialog(t("taskWords.addTask"), ADD_TASK) });

/** A repeatable subgoal also has an aim. */
export const AddRepeatableSubgoal = meta.story({
  play: opensDialog(t("taskWords.addTask"), ADD_TASK, click("radio", t("passages.kinds.habit"))),
});

export const NewEssay = meta.story({
  play: opensDialog(
    t("goalOverview.newPassage.title"),
    click("button", t("goalOverview.allPassages.newPassage")),
  ),
});

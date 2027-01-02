import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensConfirmation, opensDialog, write } from "#storybook/shared/open-dialog.ts";
import { QUICK_ADD_GOALS } from "#storybook/shared/quick-add.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";

const EDIT = [
  click("button", t("passages.actions", { text: "Renew my passport" })),
  click("menuitem", t("taskWords.editTask")),
];

const meta = preview.meta({
  component: HomePage,
  decorators: [signedInPage(<HomePlaces />)],
  parameters: { layout: "fullscreen" },
  args: { activity: ACTIVITY, fight: undefined, home: HOME },
});

export const AddGoal = meta.story({
  play: opensDialog(t("newGoal.title"), click("button", t("newGoal.open"))),
});

/** The button next to Add Goal opens Quick Add. */
export const AddSubgoal = meta.story({
  beforeEach: (): void => {
    mocked(listQuickAddGoalsAction).mockResolvedValue({ kind: "saved", goals: QUICK_ADD_GOALS });
  },
  play: opensDialog(t("quickAdd.heading"), click("button", t("home.addTask"))),
});

/** From here, the dialog also links to the subgoal's goal. */
export const EditSubgoal = meta.story({ play: opensDialog(t("taskWords.editTask"), ...EDIT) });

export const LeaveWithoutSaving = meta.story({
  play: opensConfirmation(
    t("taskEdit.leave"),
    ...EDIT,
    write(t("taskWords.task"), " at the post office"),
    click("button", t("taskEdit.goToGoal")),
  ),
});

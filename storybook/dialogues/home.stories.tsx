import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensConfirmation, opensDialog, write } from "#storybook/shared/open-dialog.ts";
import { QUICK_ADD_GOALS } from "#storybook/shared/quick-add.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { t } from "#tests/shared/site-text.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import type { HomeWidget } from "@/domain/features/home/home-pins.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";

const EDIT = [
  click("button", t("passages.actions", { text: "Renew my passport" })),
  click("menuitem", t("taskWords.editTask")),
];

/** Opens a widget from the list of them all, which shows it in a dialog. */
function opensWidget(widget: HomeWidget): ReturnType<typeof opensDialog> {
  const name = t(`home.widgets.${widget}.name`);
  return opensDialog(name, click("button", name, ["table", t("home.all")]));
}

const meta = preview.meta({
  component: HomePage,
  decorators: [signedInPage(<HomePlaces />)],
  parameters: { layout: "fullscreen" },
  args: {
    activity: { ...ACTIVITY, skirmish: undefined },
    fight: undefined,
    home: HOME,
  },
});

/** The Menu's button opens Quick Add. */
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

export const FleeAsHost = meta.story({
  args: { fight: SKIRMISH_IN_PROGRESS },
  play: opensConfirmation(t("skirmish.hostFlee.title"), click("button", t("fights.flee"))),
});

export const HealthWidget = meta.story({ play: opensWidget("vitals") });

export const FightWidget = meta.story({
  args: { fight: SKIRMISH_IN_PROGRESS },
  play: opensWidget("fight"),
});

export const GoalMonitorWidget = meta.story({ play: opensWidget("consistency") });

export const MenuWidget = meta.story({ play: opensWidget("inbox") });

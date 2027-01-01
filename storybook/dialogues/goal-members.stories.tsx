import preview from "#.storybook/preview.tsx";
import { goalPartPage } from "#storybook/shared/goal-page.ts";
import { JOINED_GOAL, THESIS_GOAL, THESIS_MEMBERS } from "#storybook/shared/goals.ts";
import { click, opensConfirmation } from "#storybook/shared/open-dialog.ts";
import { MEMBER_ID, OWNER_ID, SHARED_PEOPLE } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const NAME = SHARED_PEOPLE.members[0]?.displayName ?? "";

const meta = preview.meta({
  component: GoalPage,
  decorators: [goalPartPage(t("goalMembers.heading"))],
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: THESIS_MEMBERS,
  },
});

export const RemoveMember = meta.story({
  play: opensConfirmation(
    t("goalMembers.removeTitle", { name: NAME }),
    click("button", t("goalMembers.removeLabel", { name: NAME })),
  ),
});

export const LeaveGoal = meta.story({
  args: { viewer: MEMBER_ID, goal: JOINED_GOAL },
  play: opensConfirmation(t("goalMembers.leaveTitle"), click("button", t("goalMembers.leave"))),
});

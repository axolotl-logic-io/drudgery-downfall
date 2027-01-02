import preview from "#.storybook/preview.tsx";
import { goalPartPage, overviewPage } from "#storybook/shared/goal-page.ts";
import {
  JOINED_GOAL,
  THESIS_CONTENTS,
  THESIS_GOAL,
  THESIS_MEMBERS,
  THESIS_PASSAGES,
} from "#storybook/shared/goals.ts";
import { THESIS_HABITS } from "#storybook/shared/habits.ts";
import { MEMBER_ID, OWNER_ID, SHARED_PEOPLE } from "#storybook/shared/people.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const POSTPONED_GOAL: Goal = { ...THESIS_GOAL, status: "postponed" };

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: THESIS_CONTENTS,
  },
});

export const Overview = meta.story({ decorators: [overviewPage(THESIS_GOAL)] });

/** A new goal, which has its lists but nothing in them. */
export const Empty = meta.story({
  decorators: [overviewPage(THESIS_GOAL)],
  args: {
    section: {
      ...THESIS_CONTENTS,
      folio: THESIS_PASSAGES.flatMap((summary) =>
        summary.content.kind === "list"
          ? [{ ...summary, content: { kind: "list", contents: [] } }]
          : [],
      ),
      habits: { ...THESIS_HABITS, habits: [] },
    },
  },
});

export const WithoutWhy = meta.story({
  decorators: [overviewPage(THESIS_GOAL)],
  args: { goal: { ...THESIS_GOAL, motivation: undefined } },
});

/** The header has the button that makes the goal active again. */
export const Postponed = meta.story({
  decorators: [overviewPage(POSTPONED_GOAL)],
  args: { goal: POSTPONED_GOAL },
});

export const Joined = meta.story({
  decorators: [overviewPage(JOINED_GOAL)],
  args: { viewer: MEMBER_ID, goal: JOINED_GOAL },
});

export const Members = meta.story({
  decorators: [goalPartPage(t("goalMembers.heading"))],
  args: { section: THESIS_MEMBERS },
});

export const OnlyMember = meta.story({
  decorators: [goalPartPage(t("goalMembers.heading"))],
  args: {
    section: { kind: "members", people: { ...SHARED_PEOPLE, members: [], invited: [] } },
  },
});

export const MembersOfJoinedGoal = meta.story({
  decorators: [goalPartPage(t("goalMembers.heading"))],
  args: { viewer: MEMBER_ID, goal: JOINED_GOAL, section: THESIS_MEMBERS },
});

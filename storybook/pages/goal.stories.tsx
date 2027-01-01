import preview from "#.storybook/preview.tsx";
import { GOALS, goalPartPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL, THESIS_PASSAGES, THESIS_TALLIES } from "#storybook/shared/goals.ts";
import { LIFE, THESIS } from "#storybook/shared/passages.ts";
import { MEMBER_ID, OWNER_ID, SHARED_PEOPLE } from "#storybook/shared/people.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { SETUP } from "#storybook/shared/zotero.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { goalOverviewBreadcrumb } from "@/web/features/goals/goal-overview-breadcrumb.tsx";
import { GoalPage, type GoalPageSection } from "@/web/features/goals/goal-page.tsx";

const JOINED_GOAL: Goal = {
  ...THESIS_GOAL,
  sharing: { kind: "joined", owner: SHARED_PEOPLE.owner.displayName },
};

const OVERVIEW: Extract<GoalPageSection, { kind: "overview" }> = {
  kind: "overview",
  folio: {
    passages: [...THESIS_PASSAGES],
    pins: THESIS_PASSAGES.map(({ passage: { id } }, row) => ({ id, row })),
    tallies: THESIS_TALLIES,
  },
  moveGoals: [THESIS, LIFE],
  zoteroSetup: undefined,
};

const MEMBERS: GoalPageSection = { kind: "members", people: SHARED_PEOPLE };

function overviewPage(goal: Goal): ReturnType<typeof sitePage> {
  return sitePage(GOALS, goalOverviewBreadcrumb(t, goal));
}

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: OVERVIEW,
    zoteroOutcome: undefined,
  },
});

export const Overview = meta.story({ decorators: [overviewPage(THESIS_GOAL)] });

export const NothingPinned = meta.story({
  decorators: [overviewPage(THESIS_GOAL)],
  args: { section: { ...OVERVIEW, folio: { ...OVERVIEW.folio, pins: [] } } },
});

export const Joined = meta.story({
  decorators: [overviewPage(JOINED_GOAL)],
  args: { viewer: MEMBER_ID, goal: JOINED_GOAL },
});

export const ZoteroSetup = meta.story({
  decorators: [overviewPage(THESIS_GOAL)],
  args: { section: { ...OVERVIEW, zoteroSetup: SETUP }, zoteroOutcome: "connected" },
});

export const Members = meta.story({
  decorators: [goalPartPage(t("goalMembers.heading"))],
  args: { section: MEMBERS },
});

export const MembersOfJoinedGoal = meta.story({
  decorators: [goalPartPage(t("goalMembers.heading"))],
  args: { viewer: MEMBER_ID, goal: JOINED_GOAL, section: MEMBERS },
});

import preview from "#.storybook/preview.tsx";
import { MEMBER_ID, OWNER_ID, SHARED_PEOPLE } from "#storybook/shared/people.ts";
import type { GoalPeople } from "@/domain/features/goals/membership.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { GoalMembers } from "@/web/features/goals/goal-members.tsx";

const GOAL = {
  id: GOAL_ID.parse("00000000-0000-4000-8000-000000000551"),
  name: "Seminar Workshop",
};

const PRIVATE_PEOPLE: GoalPeople = {
  owner: { id: OWNER_ID, displayName: "Ada Lovelace" },
  members: [],
  invited: [],
};

const meta = preview.meta({
  component: GoalMembers,
  parameters: {
    layout: "padded",
  },
  args: {
    goal: GOAL,
  },
});

export const AsOwner = meta.story({
  args: {
    viewer: OWNER_ID,
    people: SHARED_PEOPLE,
  },
});

export const AsMember = meta.story({
  args: {
    viewer: MEMBER_ID,
    people: SHARED_PEOPLE,
  },
});

export const PrivateGoal = meta.story({
  args: {
    viewer: OWNER_ID,
    people: PRIVATE_PEOPLE,
  },
});

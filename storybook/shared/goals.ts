import { NODES } from "#storybook/shared/essays.ts";
import { THESIS_HABITS } from "#storybook/shared/habits.ts";
import {
  CHAPTER_TWO,
  DONE_TASK,
  HABIT,
  HABITS,
  LIFE,
  TASK,
  TASKS,
  THESIS,
} from "#storybook/shared/passages.ts";
import { SHARED_PEOPLE } from "#storybook/shared/people.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { outlineSummary } from "@/shared/features/essays/outline.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import type { GoalPageSection } from "@/web/features/goals/goal-page.tsx";

const THESIS_GOAL: Goal = {
  id: THESIS.id,
  name: "Thesis",
  motivation: "I want to finish what I started, and teach what I learned.",
  createdAt: new Date("2026-03-01T12:00:00Z"),
  status: "active",
  sharing: { kind: "shared" },
};

/** The same goal, for someone who joined it. */
const JOINED_GOAL: Goal = {
  ...THESIS_GOAL,
  sharing: { kind: "joined", owner: SHARED_PEOPLE.owner.displayName },
};

const THESIS_PASSAGES: readonly PassageSummary[] = [
  {
    passage: TASKS,
    content: { kind: "list", contents: [TASK, DONE_TASK] },
    href: goalPath(THESIS.id),
  },
  {
    passage: HABITS,
    content: { kind: "list", contents: [HABIT] },
    href: goalPath(THESIS.id),
  },
  {
    passage: CHAPTER_TWO,
    content: { kind: "essay", essay: outlineSummary(NODES) },
    href: goalPath(THESIS.id, CHAPTER_TWO.id),
  },
];

const THESIS_CONTENTS: Extract<GoalPageSection, { kind: "contents" }> = {
  kind: "contents",
  folio: THESIS_PASSAGES,
  habits: THESIS_HABITS,
  moveGoals: [THESIS, LIFE],
};

const THESIS_MEMBERS: GoalPageSection = { kind: "members", people: SHARED_PEOPLE };

const INVITATIONS: readonly PendingGoal[] = [
  {
    goalId: GOAL_ID.parse("00000000-0000-4000-8000-000000000581"),
    name: "Autumn Colloquium",
    invitedBy: "Ada Lovelace",
  },
];

export { INVITATIONS, JOINED_GOAL, THESIS_CONTENTS, THESIS_GOAL, THESIS_MEMBERS, THESIS_PASSAGES };

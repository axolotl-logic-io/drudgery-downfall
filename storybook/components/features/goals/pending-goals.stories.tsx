import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { AnswerInvitation, PendingGoal } from "@/domain/features/goals/membership.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";

const INVITATIONS: readonly PendingGoal[] = [
  {
    goalId: GOAL_ID.parse("00000000-0000-4000-8000-000000000581"),
    name: "Autumn Colloquium",
    invitedBy: "Ada Lovelace",
  },
  {
    goalId: GOAL_ID.parse("00000000-0000-4000-8000-000000000582"),
    name: "Archival Reading Group",
    invitedBy: "Grace Hopper",
  },
];

const answerInvitation: AnswerInvitation = fn(() => Promise.resolve({ kind: "saved" as const }));

const meta = preview.meta({
  component: PendingGoals,
  parameters: {
    layout: "padded",
  },
  args: {
    answerAction: answerInvitation,
  },
});

export const MultipleInvitations = meta.story({
  args: {
    goals: INVITATIONS,
  },
});

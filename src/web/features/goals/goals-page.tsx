import type { ComponentProps, JSX } from "react";
import { answerInvitationAction } from "@/actions/features/goals/membership-actions.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { GoalCards } from "@/web/features/goals/goal-cards.tsx";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";

function GoalsPage({
  pending,
  ...cards
}: ComponentProps<typeof GoalCards> & {
  readonly pending: readonly PendingGoal[];
}): JSX.Element {
  return (
    <PageWorkspace gap={6}>
      <PassageArrival />
      <PendingGoals answerAction={answerInvitationAction} goals={pending} />
      <GoalCards {...cards} />
    </PageWorkspace>
  );
}

export { GoalsPage };

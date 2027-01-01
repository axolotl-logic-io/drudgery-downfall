import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/goals/membership-actions.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { GoalsProps } from "@/shared/features/goals/goals-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Goals } from "@/web/features/goals/goals.tsx";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";

function GoalsPage({
  pending,
  ...goals
}: GoalsProps & {
  readonly pending: readonly PendingGoal[];
}): JSX.Element {
  return (
    <PageWorkspace gap={4}>
      <PendingGoals answerAction={answerInvitationAction} goals={pending} />
      <Goals {...goals} />
    </PageWorkspace>
  );
}

export { GoalsPage };

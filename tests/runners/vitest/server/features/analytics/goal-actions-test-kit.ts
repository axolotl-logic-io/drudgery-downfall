import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { MARKED } from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface Place {
  readonly owner: User;
  readonly member: User;
  readonly outsider: User;
  readonly goalId: GoalId;
}

interface Case {
  readonly does: string;
  readonly action: ActionName;
  readonly run: (place: Place) => Promise<unknown>;
}

function start(name: string, motivation = MARKED): Promise<unknown> {
  return startGoalAction({
    submissionId: crypto.randomUUID(),
    name,
    motivation,
  });
}

function change(goalId: string, name: string, motivation = MARKED): Promise<unknown> {
  return changeGoalAction(formOf({ goalId, name, motivation }));
}

async function place(): Promise<Place> {
  const [{ owner, member, goal }, outsider] = await Promise.all([sharedGoal(MARKED), testUser()]);
  await signIn(owner);
  return { owner, member, outsider, goalId: goal.id };
}

export type { Case, Place };
export { change, place, start };

import { describe, expect, test } from "vitest";
import { setCountedFor } from "#tests/runners/vitest/server/features/goals/invitation-limit-test-kit.ts";
import {
  MARKED,
  savedAction,
  takeSavedActions,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { testAddress } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalStatusAction, startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import {
  changeGoalPinAction,
  setGoalPinPassagesAction,
} from "@/actions/features/goals/goal-pin-actions.ts";
import {
  answerInvitationAction,
  inviteToGoalAction,
  removeFromGoalAction,
} from "@/actions/features/goals/membership-actions.ts";
import { reviewGoalsAction } from "@/actions/features/goals/review-goals-action.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { GOAL_NAME_MAX, INVITATIONS_PER_HOUR, MOTIVATION_MAX } from "@/shared/constants/goals.ts";
import { type Case, change, place, start } from "./goal-actions-test-kit.ts";

interface Refusal extends Case {
  readonly reason: ActionReason;
  // Set when the request names a goal that the account can open.
  readonly isPlaced?: true;
}

const NOWHERE = "00000000-0000-4000-8000-000000000000";

const REFUSALS: readonly Refusal[] = [
  {
    does: "a new goal with no name",
    action: "goal.create",
    reason: "needs-name",
    run: () => start(" "),
  },
  {
    does: "a new goal with two lines in its name",
    action: "goal.create",
    reason: "invalid-text",
    run: () => start(`${MARKED}\nPines`),
  },
  {
    does: "a new goal with a long name",
    action: "goal.create",
    reason: "too-large",
    run: () => start(MARKED.repeat(GOAL_NAME_MAX)),
  },
  {
    does: "a new goal with a long motivation",
    action: "goal.create",
    reason: "too-large",
    run: () => start(MARKED, MARKED.repeat(MOTIVATION_MAX)),
  },
  {
    does: "a new goal without a why",
    action: "goal.create",
    reason: "needs-why",
    run: () => start(MARKED, " "),
  },
  {
    does: "a sixth active goal",
    action: "goal.create",
    reason: "limited",
    run: async ({ owner }) => {
      await fillGoals(owner);
      return await start(MARKED);
    },
  },
  {
    does: "a malformed new goal",
    action: "goal.create",
    reason: "invalid-input",
    run: () => startGoalAction(sentRequest({ name: MARKED })),
  },
  {
    does: "a malformed change",
    action: "goal.change",
    reason: "invalid-input",
    run: () => change(MARKED, MARKED),
  },
  {
    does: "renaming to nothing",
    action: "goal.change",
    reason: "needs-name",
    isPlaced: true,
    run: ({ goalId }) => change(goalId, " "),
  },
  {
    does: "removing the why",
    action: "goal.change",
    reason: "needs-why",
    isPlaced: true,
    run: ({ goalId }) => change(goalId, MARKED, " "),
  },
  {
    does: "renaming a missing goal",
    action: "goal.change",
    reason: "missing",
    run: () => change(NOWHERE, MARKED),
  },
  {
    does: "a malformed status",
    action: "goal.change-status",
    reason: "invalid-input",
    run: () => changeGoalStatusAction(sentRequest({ status: MARKED })),
  },
  {
    does: "the status of a missing goal",
    action: "goal.change-status",
    reason: "missing",
    run: () => changeGoalStatusAction(sentRequest({ goalId: NOWHERE, status: "deleted" })),
  },
  {
    does: "restoring a goal with five others active",
    action: "goal.change-status",
    reason: "limited",
    isPlaced: true,
    run: async ({ owner, goalId }) => {
      await changeGoalStatus(owner.id, goalId, "deleted");
      await fillGoals(owner);
      return await changeGoalStatusAction({ goalId, status: "active" });
    },
  },
  {
    does: "a malformed review",
    action: "goal.review",
    reason: "invalid-input",
    run: () => reviewGoalsAction(sentRequest({ choices: [] })),
  },
  {
    does: "a review of a missing goal",
    action: "goal.review",
    reason: "missing",
    run: () =>
      reviewGoalsAction(
        sentRequest({ choices: [{ goalId: NOWHERE, status: "deleted", motivation: "" }] }),
      ),
  },
  {
    does: "a malformed answer",
    action: "goal.answer-invitation",
    reason: "invalid-input",
    run: () => answerInvitationAction(sentRequest({ accept: MARKED })),
  },
  {
    does: "answering a missing invitation",
    action: "goal.answer-invitation",
    reason: "missing",
    run: () => answerInvitationAction(sentRequest({ goalId: NOWHERE, accept: true })),
  },
  {
    does: "inviting an address that isn't one",
    action: "goal.invite",
    reason: "invalid-text",
    isPlaced: true,
    run: ({ goalId }) => inviteToGoalAction({ goalId, email: MARKED }),
  },
  {
    does: "a malformed invitation",
    action: "goal.invite",
    reason: "invalid-input",
    run: () => inviteToGoalAction(sentRequest({ goalId: MARKED, email: testAddress() })),
  },
  {
    does: "inviting someone who is already in the goal",
    action: "goal.invite",
    reason: "duplicate",
    isPlaced: true,
    run: ({ goalId, member }) => inviteToGoalAction({ goalId, email: member.email }),
  },
  {
    does: "inviting to a missing goal",
    action: "goal.invite",
    reason: "missing",
    run: () => inviteToGoalAction(sentRequest({ goalId: NOWHERE, email: testAddress() })),
  },
  {
    does: "inviting too many people",
    action: "goal.invite",
    reason: "limited",
    isPlaced: true,
    run: async ({ owner, goalId }) => {
      await setCountedFor(owner, INVITATIONS_PER_HOUR);
      return await inviteToGoalAction({ goalId, email: testAddress() });
    },
  },
  {
    does: "a malformed removal",
    action: "goal.remove-member",
    reason: "invalid-input",
    run: () => removeFromGoalAction(sentRequest({ person: MARKED })),
  },
  {
    does: "removing someone who isn't in the goal",
    action: "goal.remove-member",
    reason: "missing",
    isPlaced: true,
    run: ({ goalId, outsider }) => removeFromGoalAction({ goalId, person: outsider.id }),
  },
  {
    does: "a malformed pin",
    action: "goal.move-pin",
    reason: "invalid-input",
    run: () => changeGoalPinAction(sentRequest({ kind: MARKED })),
  },
  {
    does: "malformed shown collections",
    action: "goal.choose-shown-collections",
    reason: "invalid-input",
    run: () => setGoalPinPassagesAction(sentRequest({ goalId: MARKED, passageIds: [MARKED] })),
  },
];

describe("refused goal actions", () => {
  test.for(REFUSALS)("$does saves $reason", async ({ action, reason, isPlaced, run }) => {
    const found = await place();

    await expect(run(found)).resolves.toMatchObject({ kind: "problem" });
    await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
      savedAction(action, "refused", reason, isPlaced ? { goalId: found.goalId } : {}),
    ]);
    await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
    await expect(takeSavedActions(found.outsider)).resolves.toStrictEqual([]);
  });
});

import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { addInvitee } from "#tests/shared/stored-members-test-kit.ts";
import { testAddress, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import {
  answerInvitationAction,
  inviteToGoalAction,
  removeFromGoalAction,
} from "@/actions/features/goals/membership-actions.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { type Case, change, place, start } from "./goal-actions-test-kit.ts";

const CHANGES: readonly Case[] = [
  {
    does: "changing the name and why",
    action: "goal.change",
    run: ({ goalId }) => change(goalId, MARKED),
  },
  {
    does: "changing the status with the name and why",
    action: "goal.change-status",
    run: ({ goalId }) =>
      changeGoalAction(formOf({ goalId, name: MARKED, motivation: MARKED, status: "postponed" })),
  },
  {
    does: "changing the status",
    action: "goal.change-status",
    run: ({ goalId }) => changeGoalStatusAction({ goalId, status: "deleted" }),
  },
  {
    does: "inviting",
    action: "goal.invite",
    run: ({ goalId }) => inviteToGoalAction({ goalId, email: testAddress() }),
  },
  {
    does: "removing a member",
    action: "goal.remove-member",
    run: ({ goalId, member }) => removeFromGoalAction({ goalId, person: member.id }),
  },
];

describe("goal actions", () => {
  test.for(CHANGES)("$does saves the person who did it, and where", async ({ action, run }) => {
    const found = await place();

    await expect(run(found)).resolves.toMatchObject({ kind: "saved" });
    await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
      savedAction(action, "saved", null, { goalId: found.goalId }),
    ]);
    await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
  });

  test.for(CHANGES)(
    "$does saves a failure when the change can't be saved",
    async ({ action, run }) => {
      const found = await place();
      spyOnErrorLog();
      await whileChangesFail(() => expect(run(found)).resolves.toMatchObject({ kind: "problem" }));

      await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
        savedAction(action, "failed", "database-unreachable", {
          goalId: found.goalId,
        }),
      ]);
    },
  );

  test("a new goal is saved before its page opens, and a failure is saved too", async () => {
    const user = await testUser();
    await signIn(user);
    const opened = await redirectOf(() => start(MARKED, MARKED));
    const [saved, ...others] = await takeSavedActions(user);
    const goalId = saved?.goalId ?? null;

    expect(others).toStrictEqual([]);
    expect(saved).toStrictEqual(savedAction("goal.create", "saved", null, { goalId }));
    expect(goalId).not.toBeNull();
    expect(opened).toBe(`${GOALS_PATH}/${goalId}`);

    spyOnErrorLog();
    await whileChangesFail(() => start(MARKED));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("goal.create", "failed", "database-unreachable"),
    ]);
  });

  test("an answer names only the invited person, and a failure is saved", async () => {
    const { owner, outsider, goalId } = await place();
    await addInvitee(owner, goalId, outsider);
    await signIn(outsider);
    spyOnErrorLog();
    await whileChangesFail(() => answerInvitationAction({ goalId, accept: true }));

    // The goal isn't open to someone who hasn't joined it.
    await expect(takeSavedActions(outsider)).resolves.toStrictEqual([
      savedAction("goal.answer-invitation", "failed", "database-unreachable"),
    ]);

    await answerInvitationAction({ goalId, accept: true });

    await expect(takeSavedActions(outsider)).resolves.toStrictEqual([
      savedAction("goal.answer-invitation", "saved", null, { goalId }),
    ]);
    await expect(takeSavedActions(owner)).resolves.toStrictEqual([]);
  });

  test("leaving a goal is saved before the redirect", async () => {
    const { member, goalId } = await place();
    await signIn(member);
    await redirectOf(() => removeFromGoalAction({ goalId, person: member.id }));

    // By the time the row is saved, the goal is closed to them.
    await expect(takeSavedActions(member)).resolves.toStrictEqual([
      savedAction("goal.remove-member", "saved"),
    ]);
  });

  test("signed-out use only adds to a count", async () => {
    const found = await place();
    forgetSessionCookie();
    for (const { action, run } of CHANGES) {
      const before = await signedOutCount(action, "refused");
      await redirectOf(() => run(found));

      await expect(signedOutCount(action, "refused")).resolves.toBeGreaterThan(before);
    }

    await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([]);
    await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
  });
});

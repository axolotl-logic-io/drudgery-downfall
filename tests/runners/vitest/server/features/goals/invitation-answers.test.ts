import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import {
  listGoals,
  listPendingGoals,
} from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addInvitee, ownerWithTwoGoals } from "#tests/shared/stored-members-test-kit.ts";
import { listGoalPeople } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { answerInvitationAction } from "@/actions/features/goals/membership-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";

const GONE: ActionResult = { kind: "problem", text: t("invitations.failed") };

describe("answering an invitation to a goal", () => {
  test("accepting one pending goal leaves the others pending, and can't be done twice", async () => {
    const { owner, first, second } = await ownerWithTwoGoals();
    const user = await testUser();
    await addInvitee(owner, first.id, user);
    await addInvitee(owner, second.id, user);
    await signIn(user);

    await expect(answerInvitationAction({ goalId: first.id, accept: true })).resolves.toStrictEqual(
      { kind: "saved" },
    );
    expect((await listGoals(user.id)).map(({ id }) => id)).toStrictEqual([first.id]);
    await expect(listPendingGoals(user.id)).resolves.toMatchObject([{ goalId: second.id }]);
    await expect(answerInvitationAction({ goalId: first.id, accept: true })).resolves.toStrictEqual(
      GONE,
    );
  });

  test("a goal joined with five others active arrives postponed", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const user = await testUser();
    await fillGoals(user);
    await addInvitee(owner, first.id, user);
    await signIn(user);

    await expect(answerInvitationAction({ goalId: first.id, accept: true })).resolves.toStrictEqual(
      { kind: "saved" },
    );
    await expect(getGoal(user.id, first.id)).resolves.toMatchObject({ status: "postponed" });
    await expect(getGoal(owner.id, first.id)).resolves.toMatchObject({ status: "active" });
  });

  test("declining removes the invitation for good, without opening the goal", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const user = await testUser();
    await addInvitee(owner, first.id, user);
    await signIn(user);

    await expect(
      answerInvitationAction({ goalId: first.id, accept: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(listPendingGoals(user.id)).resolves.toStrictEqual([]);
    await expect(answerInvitationAction({ goalId: first.id, accept: true })).resolves.toStrictEqual(
      GONE,
    );
    await expect(getGoal(user.id, first.id)).resolves.toBeUndefined();
  });

  test("answering an invitation withdrawn meanwhile fails and refreshes the invitations", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const user = await testUser();
    await addInvitee(owner, first.id, user);

    await expect(
      removeFromGoal(owner.id, { goalId: first.id, person: user.id }),
    ).resolves.toStrictEqual({ kind: "saved", removed: "invitation" });

    await signIn(user);

    await expect(
      doesWriteExpireRead(
        () => listPendingGoals(user.id),
        async () => {
          await expect(
            answerInvitationAction({ goalId: first.id, accept: true }),
          ).resolves.toStrictEqual(GONE);
        },
      ),
    ).resolves.toBe(true);
    await expect(listPendingGoals(user.id)).resolves.toStrictEqual([]);
    await expect(getGoal(user.id, first.id)).resolves.toBeUndefined();

    // The action's usage record reads the invited person's account.
    await afterTasksDone();

    await expect(
      doesWriteExpireRead(
        () => getGoal(owner.id, first.id),
        () => answerInvitationAction({ goalId: first.id, accept: true }),
      ),
    ).resolves.toBe(false);
  });

  test("an invitation shows only the goal's name and inviter, and opens nothing", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const user = await testUser();
    await addInvitee(owner, first.id, user);

    await expect(listPendingGoals(user.id)).resolves.toStrictEqual([
      {
        goalId: first.id,
        name: first.name,
        invitedBy: owner.email,
      },
    ]);
    await expect(listGoalPeople(user.id, first.id)).resolves.toBeUndefined();
    await expect(listGoals(user.id)).resolves.toStrictEqual([]);
  });
});

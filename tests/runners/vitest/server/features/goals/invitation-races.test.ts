import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { listPendingGoals } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/goal-members-test-kit.ts";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { accountOf, invite, ownerWithTwoGoals } from "#tests/shared/stored-members-test-kit.ts";
import { testAddress, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import {
  acceptInvitationLink,
  answerInvitation,
} from "@/server/features/goals/invitation-answer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { countedFor } from "./invitation-limit-test-kit.ts";

const MANY = 5;

interface Joining {
  readonly user: User;
  readonly goal: Goal;
  readonly token: string;
}

describe("an invitation sent while its invitee joins", () => {
  test.for([
    {
      way: "Goals",
      accept: ({ user, goal }: Joining): Promise<unknown> =>
        answerInvitation(user.id, goal.id, "accept"),
    },
    {
      way: "the emailed link",
      accept: ({ token }: Joining): Promise<unknown> =>
        acceptInvitationLink(token, new Date(), {
          name: { kind: "valid", name: "Morgan" },
          timeZone: "UTC",
        }),
    },
  ])("from $way leaves no invitation pending", async ({ accept }) => {
    const { owner, first: goal } = await ownerWithTwoGoals();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, goal.id, user.email);

    const membership = and(eq(goalMembers.goalId, goal.id), eq(goalMembers.userId, user.id));

    const [, invited] = await writeWhileHeld(
      async (tx, startWrites) => {
        await tx.insert(goalMembers).values({ goalId: goal.id, userId: user.id });
        await startWrites();
        await tx.delete(goalMembers).where(membership);
      },
      () => accept({ user, goal, token }),
      () => invite(owner, goal.id, user.email),
    );

    expect(invited).toStrictEqual({
      status: "fulfilled",
      value: { kind: "in-goal" },
    });
    await expect(getGoal(user.id, goal.id)).resolves.toBeDefined();
    await expect(listPendingGoals(user.id)).resolves.toStrictEqual([]);
  });
});

describe("an invitation sent beside another", () => {
  test("finds the account another request makes for its address meanwhile, and counts once", async () => {
    const { owner, first } = await ownerWithTwoGoals();
    const address = testAddress();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await tx.insert(users).values({ email: address, accountState: "invited" });
          await startWrites();
        },
        () => invite(owner, first.id, address),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "invited" } }]);

    const invitee = await accountOf(address);

    await expect(
      getDb()
        .select({ goalId: goalInvitations.goalId })
        .from(goalInvitations)
        .where(eq(goalInvitations.inviteeId, invitee.id)),
    ).resolves.toStrictEqual([{ goalId: first.id }]);
    await expect(countedFor(owner)).resolves.toStrictEqual([1]);
  });

  test("from each of several goals at once makes one account with every invitation", async () => {
    const inviters = await Promise.all(Array.from({ length: MANY }, ownerWithTwoGoals));
    const address = testAddress();
    const answers = await Promise.all(
      inviters.map(({ owner, first }) => invite(owner, first.id, address)),
    );
    const invitee = await accountOf(address);
    const invitations = await getDb()
      .select({ goalId: goalInvitations.goalId })
      .from(goalInvitations)
      .where(eq(goalInvitations.inviteeId, invitee.id));

    expect(new Set(answers.map(({ kind }) => kind))).toStrictEqual(new Set(["invited"]));
    expect(new Set(invitations.map(({ goalId }) => goalId))).toStrictEqual(
      new Set(inviters.map(({ first }) => first.id)),
    );
  });
});

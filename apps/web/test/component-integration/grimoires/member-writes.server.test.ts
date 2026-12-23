// What inviting, answering and removing send to the database, however many
// people and quests there are, and inviters who invite one new address at
// once.
import { eq, like } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answers.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  accountOf,
  addInvitee,
  addMember,
  invite,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";

const MANY = 5;

interface SharedGrimoire {
  readonly owner: User;
  readonly questId: GrimoireId;
  readonly member: User;
}

// A quest with one member, and with count more members and pending invitees.
async function sharedGrimoire(count: number): Promise<SharedGrimoire> {
  const { owner, first } = await ownerWithTwoGrimoires();
  const member = await testUser();
  await addMember(owner, first.id, member);
  await Promise.all(
    Array.from({ length: count }, async () => {
      await addMember(owner, first.id, await testUser());
      await addInvitee(owner, first.id, await testUser());
    }),
  );
  return { owner, questId: first.id, member };
}

// How many invitations the inviter's limit has counted.
async function countedFor(inviter: User): Promise<number[]> {
  const rows = await getDb()
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(like(rateLimits.key, `%${inviter.id}`));
  return rows.map(({ count }) => count);
}

describe("an invitation", () => {
  test.each([0, MANY])(
    "locks, then writes once, with %d more members and invitees",
    async (count) => {
      const { owner, questId, member } = await sharedGrimoire(count);
      const existing = await testUser();
      const address = testAddress();

      await expect(
        statementsOf(() => invite(owner, questId, address)),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => invite(owner, questId, address)),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => invite(owner, questId, existing.email)),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => invite(owner, questId, member.email)),
      ).resolves.toHaveLength(2);
    },
  );

  test("over the limit counts, and makes no account", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const address = testAddress();
    await invite(owner, first.id, address);
    await getDb()
      .update(rateLimits)
      .set({ count: INVITATIONS_PER_HOUR })
      .where(like(rateLimits.key, `%${owner.id}`));
    const another = testAddress();
    const statements = await statementsOf(async () => {
      await expect(invite(owner, first.id, another)).resolves.toStrictEqual({
        kind: "limited",
      });
    });

    expect(statements).toHaveLength(2);
    await expect(countedFor(owner)).resolves.toStrictEqual([
      INVITATIONS_PER_HOUR + 1,
    ]);
    await expect(accountOf(another)).rejects.toThrow("has no account");
  });

  test("finds the account another request makes for its address meanwhile, and counts once", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const address = testAddress();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await tx
            .insert(users)
            .values({ email: address, accountState: "invited" });
          await startWrites();
        },
        () => invite(owner, first.id, address),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "invited" } },
    ]);

    const invitee = await accountOf(address);

    await expect(
      getDb()
        .select({ questId: grimoireInvitations.questId })
        .from(grimoireInvitations)
        .where(eq(grimoireInvitations.inviteeId, invitee.id)),
    ).resolves.toStrictEqual([{ questId: first.id }]);
    await expect(countedFor(owner)).resolves.toStrictEqual([1]);
  });

  test("from each of several quests at once makes one account with every invitation", async () => {
    const inviters = await Promise.all(
      Array.from({ length: MANY }, ownerWithTwoGrimoires),
    );
    const address = testAddress();
    const answers = await Promise.all(
      inviters.map(({ owner, first }) => invite(owner, first.id, address)),
    );
    const invitee = await accountOf(address);
    const invitations = await getDb()
      .select({ questId: grimoireInvitations.questId })
      .from(grimoireInvitations)
      .where(eq(grimoireInvitations.inviteeId, invitee.id));

    expect(new Set(answers.map(({ kind }) => kind))).toStrictEqual(
      new Set(["invited"]),
    );
    expect(new Set(invitations.map(({ questId }) => questId))).toStrictEqual(
      new Set(inviters.map(({ first }) => first.id)),
    );
  });
});

describe("an answer and a removal", () => {
  test.each([0, MANY])(
    "each lock, then write once, with %d more members and invitees",
    async (count) => {
      const { owner, questId, member } = await sharedGrimoire(count);
      const invitee = await testUser();
      const { id: declined } = await testData(owner).quest();
      await addInvitee(owner, questId, invitee);
      await addInvitee(owner, declined, invitee);

      await expect(
        statementsOf(() => answerInvitation(invitee.id, questId, "accept")),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => answerInvitation(invitee.id, declined, "decline")),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => answerInvitation(invitee.id, declined, "accept")),
      ).resolves.toHaveLength(2);

      const removal = { questId, person: member.id };

      await expect(
        statementsOf(() => removeFromGrimoire(owner.id, removal)),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => removeFromGrimoire(owner.id, removal)),
      ).resolves.toHaveLength(2);
      await expect(removeFromGrimoire(owner.id, removal)).resolves.toBe(
        "missing",
      );
    },
  );
});

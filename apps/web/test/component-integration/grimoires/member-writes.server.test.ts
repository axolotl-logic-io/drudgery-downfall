// The limit on invitations, inviters who invite one new address at once, and
// answers and removals that come again.
import { eq, like } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answer-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  accountOf,
  addInvitee,
  invite,
  ownerWithTwoGrimoires,
  sharedGrimoire,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";

const MANY = 5;

// How many invitations the inviter's limit has counted.
async function countedFor(inviter: User): Promise<number[]> {
  const rows = await getDb()
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(like(rateLimits.key, `%${inviter.id}`));
  return rows.map(({ count }) => count);
}

describe("an invitation", () => {
  test("over the limit counts, and makes no account", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const address = testAddress();
    await invite(owner, first.id, address);
    await getDb()
      .update(rateLimits)
      .set({ count: INVITATIONS_PER_HOUR })
      .where(like(rateLimits.key, `%${owner.id}`));
    const another = testAddress();

    await expect(invite(owner, first.id, another)).resolves.toStrictEqual({
      kind: "limited",
    });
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
        .select({ grimoireId: grimoireInvitations.grimoireId })
        .from(grimoireInvitations)
        .where(eq(grimoireInvitations.inviteeId, invitee.id)),
    ).resolves.toStrictEqual([{ grimoireId: first.id }]);
    await expect(countedFor(owner)).resolves.toStrictEqual([1]);
  });

  test("from each of several grimoires at once makes one account with every invitation", async () => {
    const inviters = await Promise.all(
      Array.from({ length: MANY }, ownerWithTwoGrimoires),
    );
    const address = testAddress();
    const answers = await Promise.all(
      inviters.map(({ owner, first }) => invite(owner, first.id, address)),
    );
    const invitee = await accountOf(address);
    const invitations = await getDb()
      .select({ grimoireId: grimoireInvitations.grimoireId })
      .from(grimoireInvitations)
      .where(eq(grimoireInvitations.inviteeId, invitee.id));

    expect(new Set(answers.map(({ kind }) => kind))).toStrictEqual(
      new Set(["invited"]),
    );
    expect(
      new Set(invitations.map(({ grimoireId }) => grimoireId)),
    ).toStrictEqual(new Set(inviters.map(({ first }) => first.id)));
  });
});

describe("an answer and a removal", () => {
  test("that come again find nothing to change", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const invitee = await testUser();
    await addInvitee(owner, grimoire.id, invitee);
    await answerInvitation(invitee.id, grimoire.id, "decline");

    await expect(
      answerInvitation(invitee.id, grimoire.id, "accept"),
    ).resolves.toBe("missing");

    const removal = { grimoireId: grimoire.id, person: member.id };
    await removeFromGrimoire(owner.id, removal);

    await expect(removeFromGrimoire(owner.id, removal)).resolves.toBe(
      "missing",
    );
  });
});

import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { listPendingGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import {
  acceptInvitationLink,
  answerInvitation,
} from "@/server/features/grimoires/invitation-answer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { countedFor } from "./invitation-limit-test-kit.ts";

const MANY = 5;

interface Joining {
  readonly user: User;
  readonly grimoire: Grimoire;
  // Of the invitation's emailed link.
  readonly token: string;
}

describe("an invitation sent while its invitee joins", () => {
  test.for([
    {
      way: "Grimoires",
      accept: ({ user, grimoire }: Joining): Promise<unknown> =>
        answerInvitation(user.id, grimoire.id, "accept"),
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
    const { owner, first: grimoire } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, grimoire.id, user.email);

    const membership = and(
      eq(grimoireMembers.grimoireId, grimoire.id),
      eq(grimoireMembers.userId, user.id),
    );

    const [, invited] = await writeWhileHeld(
      async (tx, startWrites) => {
        // Accepting waits to save the membership until this one goes again.
        await tx
          .insert(grimoireMembers)
          .values({ grimoireId: grimoire.id, userId: user.id });
        await startWrites();
        await tx.delete(grimoireMembers).where(membership);
      },
      () => accept({ user, grimoire, token }),
      () => invite(owner, grimoire.id, user.email),
    );

    expect(invited).toStrictEqual({
      status: "fulfilled",
      value: { kind: "in-grimoire" },
    });
    await expect(getGrimoire(user.id, grimoire.id)).resolves.toBeDefined();
    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([]);
  });
});

describe("an invitation sent beside another", () => {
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

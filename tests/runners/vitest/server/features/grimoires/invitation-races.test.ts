import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import { testAddress } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { countedFor } from "./invitation-limit-test-kit.ts";

const MANY = 5;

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

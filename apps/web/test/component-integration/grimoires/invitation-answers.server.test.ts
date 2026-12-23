// Answers to pending quest invitations from Quests, one quest at a time.

import { describe, expect, test } from "vitest";
import { answerInvitationAction } from "@/actions/features/grimoires/membership-actions.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { removeFromGrimoire } from "@/server/db/features/grimoires/membership-writes.ts";
import {
  listGrimoires,
  listPendingGrimoires,
} from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  addInvitee,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import { listGrimoirePeople } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";

describe("use_case_accept_pending_grimoire", () => {
  test("accepting one pending quest leaves the others pending", async () => {
    const [{ owner, first, second }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addInvitee(owner, first.id, user);
    await addInvitee(owner, second.id, user);
    await signIn(user);

    await expect(
      answerInvitationAction({ questId: first.id, accept: true }),
    ).resolves.toStrictEqual({ kind: "done" });
    expect((await listGrimoires(user.id)).map(({ id }) => id)).toStrictEqual([
      first.id,
    ]);
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { questId: second.id },
    ]);
    await expect(
      answerInvitationAction({ questId: first.id, accept: true }),
    ).resolves.toStrictEqual({ kind: "failed" });
  });

  test("declining removes the invitation without opening the quest", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addInvitee(owner, first.id, user);
    await signIn(user);

    await expect(
      answerInvitationAction({ questId: first.id, accept: false }),
    ).resolves.toStrictEqual({ kind: "done" });
    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([]);
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
  });

  test("answering an invitation withdrawn meanwhile fails and refreshes the invitations", async () => {
    expect.hasAssertions();

    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addInvitee(owner, first.id, user);

    await expect(
      removeFromGrimoire(owner.id, { questId: first.id, person: user.id }),
    ).resolves.toBe("removed");

    await signIn(user);

    await expect(
      doesWriteExpireRead(
        () => listPendingGrimoires(user.id),
        async () => {
          await expect(
            answerInvitationAction({ questId: first.id, accept: true }),
          ).resolves.toStrictEqual({ kind: "failed" });
        },
      ),
    ).resolves.toBe(true);
    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([]);
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
  });

  test("an invitation shows only the quest's name and inviter, and opens nothing", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addInvitee(owner, first.id, user);

    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([
      {
        questId: first.id,
        name: first.name,
        status: "active",
        invitedBy: owner.email,
        invitedAt: matching.any(Date),
      },
    ]);
    await expect(
      listGrimoirePeople(user.id, first.id),
    ).resolves.toBeUndefined();
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([]);
  });
});
